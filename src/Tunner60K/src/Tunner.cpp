// Standalone MSFS 2024 ground-service demonstration for Delta's C17 v4.7.0.
#include <MSFS/MSFS.h>
#include <MSFS/MSFS_WindowsTypes.h>
#include <MSFS/MSFS_Vars.h>
#include <SimConnect.h>
#include <cmath>
#include <cstring>
extern "C" void __stack_chk_fail() { __builtin_trap(); }
namespace {
constexpr double rad = 0.017453292519943295, mass=14000, dock=21.50;
constexpr double reverseSeconds=9., parkedSeconds=15.;
constexpr char vehicle[]="RR88 Tunner 60K";
enum Field {READY,REQUEST,ABORT,PHASE,ERROR_CODE,APPROACH,TRANSFER,DECK,HANDOFF,LOADED,TRIM,S1,S2,S3,S4,S5,S6,BRIDGE,COUNT};
const char* names[COUNT]={"READY","REQUEST","ABORT","PHASE","ERROR","APPROACH","TRANSFER","DECK_M","HANDOFF","LOADED","TRIM_CM","SLOPE_1","SLOPE_2","SLOPE_3","SLOPE_4","SLOPE_5","SLOPE_6","BRIDGE"};
enum Step {Idle,Opening,Spawning,Approach,Raise,Transfer,Verify,Lower,Depart,Complete,Stopped};
FsLVarId ctrl[COUNT]; FsUnitId num;
HANDLE sc=0;
bool online=false,paused=false;
DWORD serial=100,pending=0,object=0;
Step state=Idle;
double age=0,since=0,trim=0;
struct Air {double lat,lon,heading,pitch,ground,alt,fore,aft,gross; char title[256];};
Air anchor{};
struct Position {double lat,lon,heading;};
struct Feedback {Position point; double altitude,pitch,bank;};
static_assert(sizeof(Feedback)==48 && sizeof(Position)==24);
Feedback truck{};
double northScale=0,eastScale=0,c=1,s=0,lastSample=-1,alignedSince=-1;
double interrupted=-1;
DWORD stream=0,samples=0,received=0,consumed=0;
double limit(double v,double low=0,double high=1){return std::fmax(low,std::fmin(high,v));}
double ease(double v){double t=limit(v);return t*t*(3-2*t);}
double read(Field f){double v=0;return fsVarsLVarGet(ctrl[f],num,&v)==FS_VAR_ERROR_NONE && std::isfinite(v)?v:0;}
void put(Field f,double v){fsVarsLVarSet(ctrl[f],num,v);}
bool a(const char* key,const char* unit,double& v,int idx=-1,FsObjectId target=FS_OBJECT_ID_USER_AIRCRAFT){
    FsVarParamVariant p{}; p.type=FsVarParamTypeInteger; p.intValue=idx;
    FsVarParamArray args{}; if(idx!=-1)args={1,&p};
    return fsVarsAVarGet(fsVarsGetAVarId(key),fsVarsGetUnitId(unit),args,&v,target)==FS_VAR_ERROR_NONE && std::isfinite(v);
}
// An independent position read for hosts with delayed periodic dispatch.
// Never substitute the commanded location for the measured vehicle location.
bool pollTruck(){
    if(!object||object>(FS_OBJECT_ID_MAX))return false;
    Feedback f{};
    if(!a("PLANE LATITUDE","degrees",f.point.lat,-1,object)||
       !a("PLANE LONGITUDE","degrees",f.point.lon,-1,object)||
       !a("PLANE HEADING DEGREES TRUE","degrees",f.point.heading,-1,object)||
       !a("PLANE ALTITUDE","meters",f.altitude,-1,object)||
       !a("PLANE PITCH DEGREES","degrees",f.pitch,-1,object)||
       !a("PLANE BANK DEGREES","degrees",f.bank,-1,object))return false;
    truck=f;lastSample=since;
    return true;
}
bool l(const char* key,double& v){
    return fsVarsLVarGet(fsVarsGetLVarId(key),num,&v)==FS_VAR_ERROR_NONE && std::isfinite(v);
}
bool running(){return state>=Opening && state<=Depart;}
void phase(Step s){state=s;age=0;put(PHASE,s);}
void removeOwned(DWORD id){if(sc&&id&&id<=(FS_OBJECT_ID_MAX))SimConnect_AIRemoveObject(sc,id,serial++);}
void clear(int err=0,Step next=Idle){
    DWORD id=object; object=pending=stream=0; removeOwned(id);
    phase(next);put(ERROR_CODE,err);
    put(REQUEST,0);put(ABORT,0);
}
void fault(int err){clear(err,Stopped);}
void resetMotion(){
    put(APPROACH,0);put(BRIDGE,0);put(TRANSFER,0);put(DECK,1.43);put(HANDOFF,0);put(LOADED,0);
    for(int i=0;i<6;i++)put(Field(S1+i),0);
}
bool allowed(const char* title){
    // Only known Delta 4.7.0 variants. Other C-17 products must not inherit this mapping.
    const char* liveries[]={
        "C17 RCAF 701","C17 RAF 171","C17 USAF ED3121","Boeing C17 USAF 30601",
        "Boeing C17 USAF 66165","Boeing C17 USAF 88200","Boeing C17 USAF 3113","Boeing C17 USAF 5147",
        "Boeing C17 USAF 1109","Altus C17 USAF AF0601","Anchorage C17 USAF AF0601","Memphis C17 USAF AF0042",
        "Boeing C17 NATO 03","Boeing C17 RAAF 206","Boeing C17 IAF","Boeing C17 House Livery",
        "Boeing C17 USAF CH7187","Boeing C17 USAF CH7189","Boeing C17 USAF CH7190","Boeing C17 USAF CH7191",
        "Boeing C17 USAF CH8204","Boeing C17 USAF CH9207","Boeing C17 Factory"};
    for(auto* s:liveries)if(std::strcmp(title,s)==0)return true;
    return false;
}
double deck(const Air& v){
    // Level-ramp trailing edge in Delta's model. Put the shoe 5 mm above
    // the surface at the lip. The loader and airplane can be on different grades.
    return v.alt-truck.altitude-1.705*std::cos(rad*v.pitch)+.005+
        13.718*std::sin(rad*v.pitch)+(dock-13.718)*std::sin(rad*truck.pitch)+trim;
}
int check(Air& v){
    double count,on,brake,vel,bank,mode,door,b4,b5;
    if(fsVarsAVarBufferGet(fsVarsGetAVarId("TITLE"),fsVarsGetUnitId("string"),{},v.title,255)!=FS_VAR_ERROR_NONE ||
       !allowed(v.title)||!a("PAYLOAD STATION COUNT","number",count)||count!=4) return 1;
    if(!a("SIM ON GROUND","bool",on)||on<.5||!a("BRAKE PARKING POSITION","bool",brake)||brake<.5||
       !a("GROUND VELOCITY","meters per second",vel)||std::fabs(vel)>.10) return 2;
    if(!l("C17_CargoDoor_POS",door)||door!=50||!a("LIGHT BEACON","bool",b4,4)||b4<.5||
       !a("LIGHT BEACON","bool",b5,5)||b5>.5) return 3;
    if(!l("C17_PAYLOAD_MODE",mode)||mode!=0) return 4;
    if(!a("PAYLOAD STATION WEIGHT","pounds",v.fore,3)||!a("PAYLOAD STATION WEIGHT","pounds",v.aft,4)||
       !a("TOTAL WEIGHT","pounds",v.gross)||v.gross<100000) return 6;
    if(std::fabs(v.aft)>.1 || (state<Verify&&running()&&std::fabs(v.fore)>.1)||
       (!running()&&std::fabs(v.fore)>.1)||
       ((state==Lower||state==Depart)&&std::fabs(v.fore-mass)>.5))return 5;
    if(state!=Verify && v.gross+(state==Lower||state==Depart?0:mass)>585000) return 7;
    if(!a("PLANE LATITUDE","degrees",v.lat)||!a("PLANE LONGITUDE","degrees",v.lon)||
       !a("PLANE HEADING DEGREES TRUE","degrees",v.heading)||!a("PLANE PITCH DEGREES","degrees",v.pitch)||
       !a("PLANE BANK DEGREES","degrees",bank)||!a("GROUND ALTITUDE","meters",v.ground)||
       !a("PLANE ALTITUDE","meters",v.alt)||std::fabs(v.lat)>85||std::fabs(bank)>1.0||std::fabs(v.pitch)>1.6) return 8;
    if(running()){
        if(std::strcmp(anchor.title,v.title)!=0||std::hypot(v.lat-anchor.lat,(v.lon-anchor.lon)*std::cos(rad*v.lat))*111320>.28||
           std::fabs(std::remainder(v.heading-anchor.heading,360.0))>.45)return 9;
    }
    return 0;
}
// The SimObject follows a lane change followed by five metres straight.
// Same progress and path as the wheel pivot and roll tracks in export.py.
Position path(double q){
    double along=-dock-24*(1-q),u=limit(24*q/19);
    double right=1.65*(1-u*u*u*(10+u*(-15+6*u)));
    double slope=-1.65*30*u*u*(1-u)*(1-u)/19;
    return {anchor.lat+(along*c-right*s)/northScale,
            anchor.lon+(along*s+right*c)/eastScale,
            std::fmod(360+anchor.heading+std::atan(slope)/rad,360.)};
}
bool drive(double q){
    auto p=path(q);
    if(!object||SimConnect_SetDataOnSimObject(sc,1,object,0,0,sizeof(p),&p)<0){fault(10);return false;}
    put(APPROACH,q);
    return true;
}
bool holdDock(){
    // A grounded truck can creep even on a nearly level apron. Hold the
    // original dock station only within a small, measured capture area.
    if(lastSample<0 || since-lastSample>.45)return true;
    const auto target=path(1);
    const double north=(truck.point.lat-target.lat)*northScale;
    const double east=std::remainder(truck.point.lon-target.lon,360.)*eastScale;
    if(std::hypot(north,east)>.18 ||
       std::fabs(std::remainder(truck.point.heading-target.heading,360.))>.5)return true;
    return drive(1);
}
bool aligned(const Air& v){
    if(!object||lastSample<0||since-lastSample>.45)return false;
    const double n=(truck.point.lat-v.lat)*northScale;
    const double e=std::remainder(truck.point.lon-v.lon,360.)*eastScale;
    const double h=v.heading*rad, yaw=std::remainder(truck.point.heading-v.heading,360.)*rad;
    const double forward=n*std::cos(h)+e*std::sin(h), lateral=e*std::cos(h)-n*std::sin(h);
    const double edge=-13.718*std::cos(v.pitch*rad)-1.705*std::sin(v.pitch*rad);
    const double tip=8.25*std::cos(truck.pitch*rad)+deck(v)*std::sin(truck.pitch*rad);
    const double overlap=forward+tip*std::cos(yaw)-edge;
    return std::fabs(yaw)<.45*rad && std::fabs(forward+dock)<.075 &&
           std::fabs(lateral+tip*std::sin(yaw))<.08 && overlap>.27 && overlap<.68 &&
           std::fabs(truck.pitch)<1.6 && std::fabs(truck.bank)<1.;
}
void spawn(){
    SIMCONNECT_DATA_INITPOSITION p{};
    double h=anchor.heading*rad, phi=anchor.lat*rad, sinp=std::sin(phi);
    double k=1-.00669437999014*sinp*sinp, n=6378137/std::sqrt(k), m=n*.99330562000986/k;
    northScale=m*rad; eastScale=n*std::cos(phi)*rad; c=std::cos(h); s=std::sin(h);
    auto start=path(0);
    p.Latitude=start.lat; p.Longitude=start.lon;
    p.Altitude=anchor.ground/.3048; p.Heading=start.heading; p.OnGround=1;
    samples=received=consumed=0; interrupted=alignedSince=lastSample=-1;
    pending=serial++; phase(Spawning);
    if(SimConnect_AICreateSimulatedObject(sc,vehicle,p,pending)<0)fault(10);
}
void belt(double q,const Air& v){
    put(TRANSFER,q); int inside=0;
    for(int i=0;i<6;i++){
        double end[]={8.97883,6.45867,3.91420};
        double fwd=std::fmin(end[i/2],6.075-2.43*i-dock+33*q);
        double grade=std::fmax(0.,fwd+13.718)*(std::sin(truck.pitch*rad)-std::sin(v.pitch*rad));
        put(Field(S1+i),grade);
        if(fwd>-5.9) inside++;
    }
    put(LOADED,inside);
}
bool commit(){
    // One write only. Never clear an existing load, write the aft station or edit the aircraft.
    FsVarParamVariant p{};p.type=FsVarParamTypeInteger;p.intValue=3;
    return fsVarsAVarSet(fsVarsGetAVarId("PAYLOAD STATION WEIGHT"),fsVarsGetUnitId("pounds"),{1,&p},mass)==FS_VAR_ERROR_NONE;
}
void tick(double dt){
    if(read(ABORT)>.5){clear(0,Stopped);return;}
    if(paused||dt<=0)return;
    bool start=read(REQUEST)>.5;
    if(start)put(REQUEST,0);
    if(!running()){
        if(!start)return;
        Air v{};int error=check(v);if(error){fault(error);return;}
        trim=limit(read(TRIM),-20,20)*.01;anchor=v;since=0;
        put(ERROR_CODE,0);resetMotion();phase(Opening);return;
    }
    // WASM delivers SimConnect callbacks independently of pre-physics.
    // A sample received between updates must survive until we consume it.
    bool fresh=received!=consumed;
    consumed=received;
    age+=dt;since+=dt;
    if(!fresh && ((state==Approach && age>=10)||state==Raise||state==Transfer) &&
        (lastSample<0 || since-lastSample>=.22))fresh=pollTruck();
    Air v{};int err=check(v);
    if(err){fault(err);return;}
    if(since>80){fault(11);return;}
    if(state>=Raise && state<=Lower && !holdDock())return;
    if(state==Raise||state==Transfer){
        // Check measured alignment independently of the position command.
        // Freeze the lift/belt on a brief interruption, retaining cargo
        // progress. Never commit weight during recovery.
        const bool contact=aligned(v) && (state!=Transfer ||
            (read(BRIDGE)>=.999 && std::fabs(read(DECK)-deck(v))<=.04));
        if(!contact || interrupted>=0){
            age-=dt;
            if(interrupted<0)interrupted=since;
            if(since-interrupted>=2.){fault(14);return;}
            if(!contact){samples=0;alignedSince=-1;}
            else if(fresh){
                if(!samples)alignedSince=lastSample;
                ++samples;
                if(samples>=3 && lastSample-alignedSince>=.30)interrupted=-1;
            }
            return;
        }
        if(deck(v)<1.40||deck(v)>2.60){fault(8);return;}
    }
    switch(state){
        case Opening: if(age>=1)spawn();break;
        case Spawning: if(age>=12)fault(10);break;
        case Approach:
            if(!drive(ease(age/10)))break;
            if(age>=10){
                if(!aligned(v)){alignedSince=-1;samples=0;}
                else if(fresh){
                    if(samples==0)alignedSince=lastSample;
                    ++samples;
                }
                if(fresh && samples>=3 && lastSample-alignedSince>=.30)phase(Raise);
                else if(age>=14)fault(14);
            }
            break;
        case Raise:
            put(DECK,1.43+(deck(v)-1.43)*ease(age/2.1));
            put(BRIDGE,ease((age-2.1)/.9));
            if(age>=3 && fresh)phase(Transfer);
            break;
        case Transfer:{
            put(DECK,deck(v));
            // One second easing at each end of the 19-second transfer.
            double t=limit(age,0,19), d=t<1?.5*t*t:(t<=18?t-.5:18-.5*(19-t)*(19-t));
            belt(d/18,v);
            if(age>=19 && fresh){
                if(!commit()){fault(12);break;}
                phase(Verify);
            }
            break;
        }
        case Verify:
            if(std::fabs(v.fore-mass)<.5){put(HANDOFF,1);phase(Lower);}
            else if(age>3||std::fabs(v.fore)>.1)fault(12);
            break;
        case Lower: put(BRIDGE,1-ease(age/.9));put(DECK,deck(v)+(1.43-deck(v))*ease((age-.9)/2.1));if(age>=3)phase(Depart);break;
        case Depart:
            // The truck remains empty and stationary at its staging point.
            // Keep ownership so Cancel, flight changes and deinit can remove it.
            if(drive(1-ease(age/reverseSeconds)) && age>=reverseSeconds+parkedSeconds)
                clear(0,Complete);
            break;
        default: break;
    }
}
void CALLBACK dispatch(SIMCONNECT_RECV* msg,DWORD length,void*){
    switch(msg->dwID){
    case SIMCONNECT_RECV_ID_OPEN:online=true;break;
    case SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID:{
        auto* p=static_cast<SIMCONNECT_RECV_ASSIGNED_OBJECT_ID*>(msg);
        if(!pending||p->dwRequestID!=pending||state!=Spawning){removeOwned(p->dwObjectID);break;}
        pending=0;object=p->dwObjectID;
        if(!object||object>(FS_OBJECT_ID_MAX)){object=0;fault(10);break;}
        stream=p->dwRequestID;
        if(SimConnect_RequestDataOnSimObject(sc,stream,2,object,SIMCONNECT_PERIOD_SIM_FRAME)<0){fault(10);break;}
        phase(Approach);break;
    }
    case SIMCONNECT_RECV_ID_SIMOBJECT_DATA:{
        auto* p=static_cast<SIMCONNECT_RECV_SIMOBJECT_DATA*>(msg);
        if(!object||length<40+sizeof(Feedback)||p->dwDefineID!=2||p->dwRequestID!=stream||
            p->dwObjectID!=object||p->dwDefineCount!=6)break;
        Feedback f{};
        std::memcpy(&f,&p->dwData,sizeof(f));
        if(!std::isfinite(f.point.lat)||!std::isfinite(f.point.lon)||!std::isfinite(f.point.heading)||
           !std::isfinite(f.altitude)||!std::isfinite(f.pitch)||!std::isfinite(f.bank)){lastSample=-1;break;}
        truck=f;lastSample=since;++received;
        break;
    }
    case SIMCONNECT_RECV_ID_EXCEPTION: if(running())fault(10);break;
    case SIMCONNECT_RECV_ID_EVENT_OBJECT_ADDREMOVE:{
        auto* e=static_cast<SIMCONNECT_RECV_EVENT*>(msg);
        if(e->uEventID==13&&object&&e->dwData==object){object=0;fault(13);}break;
    }
    case SIMCONNECT_RECV_ID_EVENT:
    case SIMCONNECT_RECV_ID_EVENT_FILENAME:{
        auto* e=static_cast<SIMCONNECT_RECV_EVENT*>(msg);
        if(e->uEventID==11)paused=e->dwData!=0;
        if(e->uEventID==10||e->uEventID==12){clear();resetMotion();paused=false;}
        break;
    }
    case SIMCONNECT_RECV_ID_QUIT: online=false;sc=0;clear();break;
    default:break;
    }
}
void connect(){
    if(SimConnect_Open(&sc,"RR88 | Tunner 60K",nullptr,0,0,0)<0){sc=0;return;}
    const char* fields[]={"PLANE LATITUDE","PLANE LONGITUDE","PLANE HEADING DEGREES TRUE",
        "PLANE ALTITUDE","PLANE PITCH DEGREES","PLANE BANK DEGREES"};
    for(int def=1;def<=2;def++)for(int i=0;i<3*def;i++)
        if(SimConnect_AddToDataDefinition(sc,def,fields[i],i==3?"meters":"degrees",SIMCONNECT_DATATYPE_FLOAT64)<0){
            SimConnect_Close(sc);sc=0;return;
        }
    SimConnect_SubscribeToSystemEvent(sc,10,"AircraftLoaded");
    SimConnect_SubscribeToSystemEvent(sc,11,"Pause_EX1");
    SimConnect_SubscribeToSystemEvent(sc,12,"SimStop");
    SimConnect_SubscribeToSystemEvent(sc,13,"ObjectRemoved");
    // Register once for the life of this WASM connection.
    if(SimConnect_CallDispatch(sc,dispatch,nullptr)<0){
        SimConnect_Close(sc);sc=0;online=false;
    }
}
}
extern "C" MSFS_CALLBACK void module_init(){
    num=fsVarsGetUnitId("number");
    for(int i=0;i<COUNT;i++){
        char n[72]="RR_C17_TUNNER_";std::strcat(n,names[i]);
        ctrl[i]=fsVarsRegisterLVar(n);put(Field(i),0);
    }
    resetMotion();connect();
}
extern "C" MSFS_CALLBACK void module_pre_sim_physics_update(float elapsed){
    if(!sc)connect();
    put(READY,online?1:0);
    if(online)tick(std::isfinite(elapsed)?limit(elapsed,0,.2):0);
}
extern "C" MSFS_CALLBACK void module_deinit(){
    clear();put(READY,0);if(sc)SimConnect_Close(sc);online=false;sc=0;
}
