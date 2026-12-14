// Integrated MSFS 2020 and 2024 ground-service demonstration for Delta's C17 v4.7.0.
#include <MSFS/MSFS.h>
#include <MSFS/MSFS_WindowsTypes.h>
#ifdef TUNNER_FS2020
#include <MSFS/Legacy/gauges.h>
#else
#include <MSFS/MSFS_Vars.h>
#endif
#include <SimConnect.h>
#include <cmath>
#include <cstring>
extern "C" void __stack_chk_fail() { __builtin_trap(); }
namespace {
constexpr double rad = 0.017453292519943295, dock=21.50;
constexpr double reverseSeconds=9., parkedSeconds=15.;
constexpr char vehicle[]="RR88 Tunner 60K";
constexpr char leadTitle[]="RR88 Tunner 60K Lead";
constexpr char rearTitle[]="RR88 Tunner 60K Rear";
constexpr char a22Rear[]="RR88 Tunner 60K A22 Rear";
constexpr char a22Vehicle[]="RR88 Tunner 60K A22";
enum Field {READY,REQUEST,ABORT,PHASE,ERROR_CODE,APPROACH,TRANSFER,DECK,HANDOFF,LOADED,TRIM,S1,S2,S3,S4,S5,S6,BRIDGE,
            CARGO,ACTIVE_CARGO,ISU_SUPPORTED,FULL,ACTIVE_FULL,PASS,REAR_TRANSFER,REAR_HANDOFF,
            A22_SUPPORTED,G1,G2,G3,G4,G5,G6,REAR_APPROACH,REAR_BRIDGE,REAR_DECK,INDEPENDENT,COUNT};
const char* names[COUNT]={"READY","REQUEST","ABORT","PHASE","ERROR","APPROACH","TRANSFER","DECK_M","HANDOFF","LOADED","TRIM_CM","SLOPE_1","SLOPE_2","SLOPE_3","SLOPE_4","SLOPE_5","SLOPE_6","BRIDGE",
                          "CARGO","ACTIVE_CARGO","ISU_SUPPORTED","FULL","ACTIVE_FULL","PASS","REAR_TRANSFER","REAR_HANDOFF",
                          "A22_SUPPORTED","A22_GRADE_1","A22_GRADE_2","A22_GRADE_3","A22_GRADE_4","A22_GRADE_5","A22_GRADE_6",
                          "REAR_APPROACH","REAR_BRIDGE","REAR_DECK_M","INDEPENDENT_SUPPORTED"};
enum Cargo {Pallets=0,Isu=1,A22=2};
Cargo activeCargo=Pallets;
bool activeFull=false,rear=false;
// Pounds per station, matching the three presets on Delta's Cargo tab.
double payload(){return activeCargo==A22?12000.:activeCargo==Isu?22000.:14000.;}
enum Step {Idle,Opening,Spawning,Approach,Raise,Transfer,Verify,Lower,Depart,Complete,Stopped};
#ifdef TUNNER_FS2020
ID ctrl[COUNT];
constexpr DWORD FS_OBJECT_ID_MAX = 0xffffff7fU;
#else
FsLVarId ctrl[COUNT]; FsUnitId num;
#endif
HANDLE sc=0;
bool online=false,paused=false;
DWORD serial=100;
Step state=Idle;
double age=0,since=0,trim=0;
struct Air {double lat,lon,heading,pitch,ground,alt,fore,aft,gross; char title[256];};
Air anchor{};
struct Position {double lat,lon,heading;};
struct Feedback {Position point; double altitude,pitch,bank;};
static_assert(sizeof(Feedback)==48 && sizeof(Position)==24);
struct Loader {
    DWORD object=0,pending=0,stream=0,received=0,consumed=0;
    Feedback pose{};
    double lastSample=-1;
    bool updated=false;
};
Loader lead,tail;
double northScale=0,eastScale=0,c=1,s=0,alignedSince=-1,interrupted=-1;
int samples=0;
bool joining=false,returning=false;
double parkedAt=-1;
double limit(double v,double low=0,double high=1){return std::fmax(low,std::fmin(high,v));}
double ease(double v){double t=limit(v);return t*t*(3-2*t);}
#ifdef TUNNER_FS2020
// Gauge API aircraft_varget reads the USER aircraft only. The spawned
// truck is measured exclusively by its own SimConnect feedback stream.
double read(Field f,double fallback=0){
    if(ctrl[f]<0)return fallback;
    const double v=get_named_variable_value(ctrl[f]);
    return std::isfinite(v)?v:fallback;
}
void put(Field f,double v){if(ctrl[f]>=0)set_named_variable_value(ctrl[f],v);}
bool a(const char* key,const char* unit,double& v,int idx=-1){
    const ENUM variable=get_aircraft_var_enum(key),units=get_units_enum(unit);
    if(variable<0||units<0)return false;
    v=aircraft_varget(variable,units,idx<0?0:idx);
    return std::isfinite(v);
}
bool pollTruck(Loader&){return false;}
bool l(const char* key,double& v){
    const ID id=check_named_variable(key);
    if(id<0)return false;
    v=get_named_variable_value(id);
    return std::isfinite(v);
}
bool readTitle(Air& v){
    PCSTRINGZ text=nullptr;
    if(!execute_calculator_code("(A:TITLE, string)",nullptr,nullptr,&text)||!text)return false;
    std::strncpy(v.title,text,sizeof(v.title)-1);
    v.title[sizeof(v.title)-1]=0;
    return true;
}
#else
double read(Field f,double fallback=0){double v=0;return fsVarsLVarGet(ctrl[f],num,&v)==FS_VAR_ERROR_NONE && std::isfinite(v)?v:fallback;}
void put(Field f,double v){fsVarsLVarSet(ctrl[f],num,v);}
bool a(const char* key,const char* unit,double& v,int idx=-1,FsObjectId target=FS_OBJECT_ID_USER_AIRCRAFT){
    FsVarParamVariant p{}; p.type=FsVarParamTypeInteger; p.intValue=idx;
    FsVarParamArray args{}; if(idx!=-1)args={1,&p};
    return fsVarsAVarGet(fsVarsGetAVarId(key),fsVarsGetUnitId(unit),args,&v,target)==FS_VAR_ERROR_NONE && std::isfinite(v);
}
// An independent position read for hosts with delayed periodic dispatch.
// Never substitute the commanded location for the measured vehicle location.
bool pollTruck(Loader& t){
    const auto object=t.object;
    if(!object||object>(FS_OBJECT_ID_MAX))return false;
    Feedback f{};
    if(!a("PLANE LATITUDE","degrees",f.point.lat,-1,object)||
       !a("PLANE LONGITUDE","degrees",f.point.lon,-1,object)||
       !a("PLANE HEADING DEGREES TRUE","degrees",f.point.heading,-1,object)||
       !a("PLANE ALTITUDE","meters",f.altitude,-1,object)||
       !a("PLANE PITCH DEGREES","degrees",f.pitch,-1,object)||
       !a("PLANE BANK DEGREES","degrees",f.bank,-1,object))return false;
    t.pose=f;t.lastSample=since;
    return true;
}
bool l(const char* key,double& v){
    return fsVarsLVarGet(fsVarsGetLVarId(key),num,&v)==FS_VAR_ERROR_NONE && std::isfinite(v);
}
#endif
bool running(){return state>=Opening && state<=Depart;}
void phase(Step s){state=s;age=0;put(PHASE,s);}
void removeOwned(DWORD id){if(sc&&id&&id<=(FS_OBJECT_ID_MAX))SimConnect_AIRemoveObject(sc,id,serial++);}
void resetCargo(){
    activeCargo=Pallets;
    activeFull=rear=false;
    put(CARGO,Pallets);put(ACTIVE_CARGO,Pallets);
    put(FULL,0);put(ACTIVE_FULL,0);put(PASS,0);
}
void clear(int err=0,Step next=Idle){
    const DWORD first=lead.object, second=tail.object;
    lead=Loader{};tail=Loader{};
    removeOwned(second);removeOwned(first);
    phase(next);put(ERROR_CODE,err);
    if(next==Idle)resetCargo();
    put(REQUEST,0);put(ABORT,0);
}
void fault(int err){clear(err,Stopped);}
void resetMotion(){
    put(APPROACH,0);put(BRIDGE,0);put(TRANSFER,0);put(DECK,1.43);put(HANDOFF,0);put(LOADED,0);
    put(REAR_TRANSFER,0);put(REAR_HANDOFF,0);
    put(REAR_APPROACH,0);put(REAR_BRIDGE,0);put(REAR_DECK,1.43);
    for(int i=0;i<6;i++){put(Field(S1+i),0);put(Field(G1+i),0);}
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
    return v.alt-lead.pose.altitude-1.705*std::cos(rad*v.pitch)+.005+
        13.718*std::sin(rad*v.pitch)+(dock-13.718)*std::sin(rad*lead.pose.pitch)+trim;
}
double rearDeck(const Air& v){
    // Equalize the touching ends, including the slope of each chassis.
    return deck(v)+lead.pose.altitude-tail.pose.altitude+
           7.5*std::sin(lead.pose.pitch*rad)+7.8*std::sin(tail.pose.pitch*rad);
}
int check(Air& v){
    const double mass=payload();
    double count,on,brake,vel,bank,mode,door,b4,b5;
#ifdef TUNNER_FS2020
    if(!readTitle(v) ||
#else
    if(fsVarsAVarBufferGet(fsVarsGetAVarId("TITLE"),fsVarsGetUnitId("string"),{},v.title,255)!=FS_VAR_ERROR_NONE ||
#endif
       !allowed(v.title)||!a("PAYLOAD STATION COUNT","number",count)||count!=4) return 1;
    if(!a("SIM ON GROUND","bool",on)||on<.5||!a("BRAKE PARKING POSITION","bool",brake)||brake<.5||
       !a("GROUND VELOCITY","meters per second",vel)||std::fabs(vel)>.10) return 2;
    if(!l("C17_CargoDoor_POS",door)||door!=50||!a("LIGHT BEACON","bool",b4,4)||b4<.5||
       !a("LIGHT BEACON","bool",b5,5)||b5>.5) return 3;
    if(!l("C17_PAYLOAD_MODE",mode)||mode!=(activeCargo==A22?1:0)) return 4;
    if(!a("PAYLOAD STATION WEIGHT","pounds",v.fore,3)||!a("PAYLOAD STATION WEIGHT","pounds",v.aft,4)||
       !a("TOTAL WEIGHT","pounds",v.gross)||v.gross<100000) return 6;
    // A-22s use one visibility gate for all 22 items. Reserve both empty
    // stations until both decks finish. Static loads commit one at a time.
    const bool delivered=state==Lower || state==Depart;
    if(delivered){
        if(std::fabs(v.fore-mass)>.5 ||
           (activeFull?std::fabs(v.aft-mass)>.5:std::fabs(v.aft)>.1))return 5;
    }else if(activeCargo==A22){
        if(state!=Verify && (std::fabs(v.fore)>.1 || std::fabs(v.aft)>.1))return 5;
    }else if(rear){
        if(std::fabs(v.fore-mass)>.5 || (state!=Verify && std::fabs(v.aft)>.1))return 5;
    }else if(std::fabs(v.aft)>.1 || (state!=Verify && std::fabs(v.fore)>.1))return 5;
    const int unwritten=delivered?0:activeCargo==A22?(state==Verify?0:2):
                        (state!=Verify)+(activeFull && !rear);
    if(v.gross+unwritten*mass>585000) return 7;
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
// Same paths as the wheel animations. Straighten before either bridge.
Position path(const Loader& t,double q){
    const bool back=&t==&tail;
    const double travel=back?24.2:activeFull?39.5:24.;
    const double merge=back?19.2:activeFull?29.:19.;
    const double offset=back?-4.25:activeFull?4.25:1.65;
    const double along=-dock-(back?15.3:0)-travel*(1-q),u=limit(travel*q/merge);
    const double right=offset*(1-u*u*u*(10+u*(-15+6*u)));
    const double slope=-offset*30*u*u*(1-u)*(1-u)/merge;
    return {anchor.lat+(along*c-right*s)/northScale,
            anchor.lon+(along*s+right*c)/eastScale,
            std::fmod(360+anchor.heading+std::atan(slope)/rad,360.)};
}
bool drive(Loader& t,double q){
    auto p=path(t,q);
    if(!t.object||SimConnect_SetDataOnSimObject(sc,1,t.object,0,0,sizeof(p),&p)<0){
        fault(10);return false;
    }
    put(&t==&tail?REAR_APPROACH:APPROACH,q);
    return true;
}
bool recent(const Loader& t){return t.object && t.lastSample>=0 && since-t.lastSample<=.45;}
bool nearTarget(const Loader& t,double q){
    if(!recent(t))return false;
    const auto target=path(t,q);
    const auto& p=t.pose.point;
    return std::hypot((p.lat-target.lat)*northScale,std::remainder(p.lon-target.lon,360.)*eastScale)<=.18 &&
           std::fabs(std::remainder(p.heading-target.heading,360.))<=.5;
}
// Hold against ground creep only within the measured capture area.
bool hold(Loader& t,double q){return !nearTarget(t,q)||drive(t,q);}
bool aligned(const Air& v){
    if(!recent(lead))return false;
    const auto& truck=lead.pose;
    const double n=(truck.point.lat-v.lat)*northScale;
    const double e=std::remainder(truck.point.lon-v.lon,360.)*eastScale;
    const double h=v.heading*rad,yaw=std::remainder(truck.point.heading-v.heading,360.)*rad;
    const double forward=n*std::cos(h)+e*std::sin(h), lateral=e*std::cos(h)-n*std::sin(h);
    const double edge=-13.718*std::cos(v.pitch*rad)-1.705*std::sin(v.pitch*rad);
    const double tip=8.25*std::cos(truck.pitch*rad)+deck(v)*std::sin(truck.pitch*rad);
    const double overlap=forward+tip*std::cos(yaw)-edge;
    return std::fabs(yaw)<.45*rad && std::fabs(forward+dock)<.075 &&
           std::fabs(lateral+tip*std::sin(yaw))<.08 && overlap>.27 && overlap<.68 &&
           std::fabs(truck.pitch)<1.6 && std::fabs(truck.bank)<1.;
}
bool coupled(const Air& v){
    if(!activeFull)return true;
    if(!recent(tail))return false;
    const auto& a=lead.pose;
    const auto& b=tail.pose;
    const double n=(b.point.lat-a.point.lat)*northScale;
    const double e=std::remainder(b.point.lon-a.point.lon,360.)*eastScale;
    const double h=a.point.heading*rad,yaw=std::remainder(b.point.heading-a.point.heading,360.)*rad;
    const double forward=n*std::cos(h)+e*std::sin(h), lateral=e*std::cos(h)-n*std::sin(h);
    const double tip=8.25*std::cos(b.pitch*rad)+rearDeck(v)*std::sin(b.pitch*rad);
    const double edge=-7.50*std::cos(a.pitch*rad)+deck(v)*std::sin(a.pitch*rad);
    const double overlap=forward+tip*std::cos(yaw)-edge;
    return std::fabs(yaw)<.45*rad && std::fabs(forward+15.3)<.075 &&
           std::fabs(lateral+tip*std::sin(yaw))<.08 && overlap>.27 && overlap<.68 &&
           std::fabs(b.pitch)<1.6 && std::fabs(b.bank)<1.;
}
void measure(Loader& t,bool poll){
    if(t.received!=t.consumed){
        t.consumed=t.received;t.updated=true;
    }else if(poll && (t.lastSample<0 || since-t.lastSample>=.22) && pollTruck(t))t.updated=true;
}
void resetSamples(){
    samples=0;alignedSince=-1;lead.updated=tail.updated=false;
}
// Pair independent streams even when the sim supplies them on alternating frames.
bool stable(bool contact,bool fresh){
    if(!contact){resetSamples();return false;}
    if(!fresh)return false;
    if(samples++==0)alignedSince=since;
    return samples>=3 && since-alignedSince>=.30;
}
bool requestTruck(Loader& t,const char* title){
    SIMCONNECT_DATA_INITPOSITION p{};
    const auto start=path(t,0);
    p.Latitude=start.lat;p.Longitude=start.lon;
    p.Altitude=anchor.ground/.3048;p.Heading=start.heading;p.OnGround=1;
    t.pending=serial++;
    return SimConnect_AICreateSimulatedObject(sc,title,p,t.pending)>=0;
}
void spawn(){
    double h=anchor.heading*rad, phi=anchor.lat*rad, sinp=std::sin(phi);
    double k=1-.00669437999014*sinp*sinp, n=6378137/std::sqrt(k), m=n*.99330562000986/k;
    northScale=m*rad; eastScale=n*std::cos(phi)*rad; c=std::cos(h); s=std::sin(h);
    resetSamples();interrupted=parkedAt=-1;joining=returning=false;
    phase(Spawning);
    if(!requestTruck(lead,activeCargo==A22?a22Vehicle:activeFull?leadTitle:vehicle) ||
       (activeFull && !requestTruck(tail,activeCargo==A22?a22Rear:rearTitle)))fault(10);
}
// When the second load crosses onto the lead deck, compensate for the
// difference in slope, then follow the aircraft floor beyond the ramp lip.
double correction(const Air& v,double fwd,bool second){
    const double lift=std::fmax(0.,fwd+13.718)*
        (std::sin(lead.pose.pitch*rad)-std::sin(v.pitch*rad));
    return second?lift+std::fmax(0.,fwd+dock+7.50)*
        (std::sin(tail.pose.pitch*rad)-std::sin(lead.pose.pitch*rad)):lift;
}
double positionOnBelt(double end,double start,double distance){
    const double rem=end+dock-start-distance;
    const double braking=std::fmax(0.,rem+.8);
    return end-(rem>=.8?rem:braking*braking/3.2);
}
constexpr double a22Rows[]={9.031784,7.503193,5.999405,4.514254,2.980763,1.480690,
                             -.016888,-1.481224,-2.973115,-4.507683,-6.066336};
constexpr double slots[2][2][3]={
        {{8.97883,6.45867,3.91420},{9.80843,7.02694,4.26759}},
        {{1.33144,-1.25132,-3.85891},{1.54317,-1.23832,-3.99767}}
    };
bool gradesFit(const Air& v){
    // The model's height keys span +/- 65 cm. Check the extrema along
    // each piecewise linear route before the first cargo moves.
    const double frontEnd=activeCargo==A22?a22Rows[0]:slots[0][activeCargo][0];
    const double rearEnd=activeCargo==A22?a22Rows[6]:slots[1][activeCargo][0];
    if(std::fabs(correction(v,frontEnd,false))>.65)return false;
    return !activeFull || (std::fabs(correction(v,-13.718,true))<=.65 &&
                           std::fabs(correction(v,rearEnd,true))<=.65);
}
void a22Belt(double q,const Air& v){
    // Native Airdrop_Pivot, AIRDROP_HUMMER at frame zero. Each row is a
    // pair. Keep all six front pairs aligned while the rear five roll in.
    int inside=0;
    for(int i=0;i<(rear?11:6);++i){
        const bool second=i>=6;
        const int row=second?i-6:i;
        const double start=(second?3.80-15.30:4.75)-1.90*row;
        const double travel=second?41.*q:33.*(rear?1.:q);
        const double fwd=positionOnBelt(a22Rows[i],start,travel);
        put(Field((second?S1:G1)+row),correction(v,fwd,second));
        // Count the entire pair once its trailing edge clears the ramp hinge.
        if(fwd-.63243 > -7.344325)inside+=2;
    }
    put(LOADED,inside);
}
void belt(double q,const Air& v){
    put(rear?REAR_TRANSFER:TRANSFER,q);
    if(activeCargo==A22){a22Belt(q,v);return;}
    // Each deck feeds three pairs. Keep the first belt at 100% and reuse
    // its grade channels only when the aircraft owns the forward group.
    const double nose=6.075-(rear?15.30:0.), stroke=rear?41.:33.;
    int inside=rear?6:0;
    for(int i=0;i<6;i++){
        const double fwd=positionOnBelt(slots[rear][activeCargo][i/2],nose-2.43*i,stroke*q);
        double grade=correction(v,fwd,rear);
        put(Field(S1+i),grade);
        if(fwd>-5.9) inside++;
    }
    put(LOADED,inside);
}
bool commit(int station){
    // One write per station. Never clear an existing load or retry a write.
#ifdef TUNNER_FS2020
    double weight=payload();
    return (station==3||station==4) &&
        SimConnect_SetDataOnSimObject(sc,station,SIMCONNECT_OBJECT_ID_USER,0,0,sizeof(weight),&weight)>=0;
#else
    FsVarParamVariant p{};p.type=FsVarParamTypeInteger;p.intValue=station;
    return fsVarsAVarSet(fsVarsGetAVarId("PAYLOAD STATION WEIGHT"),fsVarsGetUnitId("pounds"),{1,&p},payload())==FS_VAR_ERROR_NONE;
#endif
}
void tick(double dt){
    if(read(ABORT)>.5){clear(0,Stopped);return;}
    if(paused||dt<=0)return;
    bool start=read(REQUEST)>.5;
    if(start)put(REQUEST,0);
    if(!running()){
        if(!start)return;
        // Lock the model, gross-weight check and final write to the same
        // cargo even if a second cockpit request arrives during transfer.
        const double selection=read(CARGO,-1), full=read(FULL,-1);
        if((selection!=Pallets && selection!=Isu && selection!=A22) ||
           (full!=0 && full!=1) || (selection==A22 && full!=1)){
            resetCargo();fault(15);return;
        }
        activeCargo=static_cast<Cargo>(static_cast<int>(selection));
        activeFull=full==1;rear=false;
        Air v{};int error=check(v);if(error){fault(error);return;}
        put(ACTIVE_CARGO,activeCargo);put(ACTIVE_FULL,activeFull);put(PASS,1);
        trim=limit(read(TRIM),-20,20)*.01;anchor=v;since=0;
        put(ERROR_CODE,0);resetMotion();phase(Opening);return;
    }
    age+=dt;since+=dt;
    const bool needPose=state>=Approach && state<=Depart;
    measure(lead,needPose && (state!=Approach||age>=10));
    if(activeFull)measure(tail,needPose);
    const bool fresh=lead.updated && (!activeFull||tail.updated);
    if(fresh)lead.updated=tail.updated=false;
    Air v{};int err=check(v);
    if(err){fault(err);return;}
    if(since>(activeFull?155.:80.)){fault(11);return;}
    if(state>=Raise && state<=Lower && (!hold(lead,1)||(activeFull&&!hold(tail,1))))return;
    if(state==Raise||state==Transfer){
        // Neither bridge may move cargo until both vehicles are measured in place.
        const bool match=read(BRIDGE)>=.999 && std::fabs(read(DECK)-deck(v))<=.04 &&
            (!activeFull||(read(REAR_BRIDGE)>=.999 && std::fabs(read(REAR_DECK)-rearDeck(v))<=.04));
        const bool contact=aligned(v) && coupled(v) && (state!=Transfer||match);
        if(!contact || interrupted>=0){
            age-=dt;
            if(interrupted<0)interrupted=since;
            if(since-interrupted>=2.){fault(14);return;}
            if(stable(contact,fresh))interrupted=-1;
            return;
        }
        if(!gradesFit(v)||deck(v)<1.40||deck(v)>2.60||
           (activeFull&&(rearDeck(v)<1.40||rearDeck(v)>2.60))){fault(8);return;}
    }
    switch(state){
        case Opening: if(age>=1)spawn();break;
        case Spawning: if(age>=12)fault(10);break;
        case Approach:{
            const double duration=activeFull&&!joining?15.:10.;
            if(joining){
                if(!hold(lead,1))break;
                if(!aligned(v)){
                    age-=dt;resetSamples();
                    if(interrupted<0)interrupted=since;
                    if(since-interrupted>=2.)fault(14);
                    break;
                }
                interrupted=-1;
            }else if(activeFull&&!hold(tail,0))break;
            if(!drive(joining?tail:lead,ease(age/duration)))break;
            if(age<duration)break;
            const bool contact=aligned(v) && (!activeFull||(joining?coupled(v):nearTarget(tail,0)));
            if(stable(contact,fresh)){
                resetSamples();
                if(activeFull&&!joining){joining=true;age=0;}
                else if(!gradesFit(v))fault(8);
                else phase(Raise);
            }else if(age>=duration+4)fault(14);
            break;
        }
        case Raise:
            put(DECK,1.43+(deck(v)-1.43)*ease(age/2.1));
            put(BRIDGE,ease((age-2.1)/.9));
            if(activeFull){
                put(REAR_DECK,1.43+(rearDeck(v)-1.43)*ease(age/2.1));
                put(REAR_BRIDGE,ease((age-2.1)/.9));
            }
            if(age>=3 && fresh)phase(Transfer);
            break;
        case Transfer:{
            put(DECK,deck(v));
            if(activeFull)put(REAR_DECK,rearDeck(v));
            // One second easing at each end of each deck's transfer.
            const double duration=rear?24.:19., travel=duration-1;
            const double t=limit(age,0,duration), left=duration-t;
            const double d=t<1?.5*t*t:(t<=travel?t-.5:travel-.5*left*left);
            belt(d/travel,v);
            if(age>=duration && fresh){
                if(activeCargo==A22 && !rear){
                    rear=true;put(PASS,2);belt(0,v);phase(Transfer);
                    break;
                }
                // Delta's ADS gauge shows all A-22s if either station exceeds
                // 10,000 lb. Match the EFB's two writes in the final frame.
                if(activeCargo==A22 && !commit(3)){fault(12);break;}
                if(!commit(rear?4:3)){fault(12);break;}
                phase(Verify);
            }
            break;
        }
        case Verify:{
            if(activeCargo==A22){
                const bool foreOK=std::fabs(v.fore-payload())<.5;
                const bool aftOK=std::fabs(v.aft-payload())<.5;
                if(foreOK && aftOK){
                    put(HANDOFF,1);put(REAR_HANDOFF,1);phase(Lower);
                }else if(age>3 || (!foreOK && std::fabs(v.fore)>.1) ||
                                  (!aftOK && std::fabs(v.aft)>.1))fault(12);
                break;
            }
            const double weight=rear?v.aft:v.fore;
            if(std::fabs(weight-payload())<.5){
                put(rear?REAR_HANDOFF:HANDOFF,1);
                if(activeFull && !rear){
                    rear=true;put(PASS,2);belt(0,v);phase(Transfer);
                }else phase(Lower);
            }else if(age>3||std::fabs(weight)>.1)fault(12);
            break;
        }
        case Lower:{
            const double extension=1-ease(age/.9),q=ease((age-.9)/2.1);
            put(BRIDGE,extension);put(DECK,deck(v)+(1.43-deck(v))*q);
            if(activeFull){
                put(REAR_BRIDGE,extension);put(REAR_DECK,rearDeck(v)+(1.43-rearDeck(v))*q);
            }
            if(age>=3){resetSamples();phase(Depart);}
            break;
        }
        case Depart:{
            if(!activeFull){
                if(drive(lead,1-ease(age/reverseSeconds)) && age>=reverseSeconds+parkedSeconds)
                    clear(0,Complete);
                break;
            }
            // Clear the rear lane first. Start the next leg only after a
            // stable parking readback. Keep both trucks present for the hold.
            if(!returning){
                if(!hold(lead,1)||!drive(tail,1-ease(age/10.)))break;
                if(age>=10 && stable(nearTarget(tail,0)&&nearTarget(lead,1),fresh)){
                    returning=true;age=0;resetSamples();
                }else if(age>=14)fault(14);
                break;
            }
            if(!hold(tail,0))break;
            if(!nearTarget(tail,0)){
                age-=dt;parkedAt=-1;resetSamples();
                if(interrupted<0)interrupted=since;
                if(since-interrupted>=2.)fault(14);
                break;
            }
            interrupted=-1;
            if(!drive(lead,1-ease(age/15.)))break;
            if(age<15)break;
            if(!nearTarget(lead,0)){
                resetSamples();parkedAt=-1;
                if(age>=19)fault(14);
            }else if(parkedAt<0){
                if(stable(true,fresh))parkedAt=since;
                else if(age>=19)fault(14);
            }else if(since-parkedAt>=parkedSeconds)clear(0,Complete);
            break;
        }
        default: break;
    }
}
void CALLBACK dispatch(SIMCONNECT_RECV* msg,DWORD length,void*){
    switch(msg->dwID){
    case SIMCONNECT_RECV_ID_OPEN:online=true;break;
#ifdef TUNNER_FS2020
    case SIMCONNECT_RECV_ID_EVENT_FRAME:{
        if(!online||length<sizeof(SIMCONNECT_RECV_EVENT_FRAME))break;
        auto* frame=static_cast<SIMCONNECT_RECV_EVENT_FRAME*>(msg);
        if(frame->uEventID!=14)break;
        put(ISU_SUPPORTED,1);put(A22_SUPPORTED,1);put(INDEPENDENT,1);put(READY,1);
        const double fps=frame->fFrameRate, speed=frame->fSimSpeed;
        tick(std::isfinite(fps)&&fps>0&&std::isfinite(speed)&&speed>0 ? limit(speed/fps,0,.2) : 0.);
        break;
    }
#endif
    case SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID:{
        auto* p=static_cast<SIMCONNECT_RECV_ASSIGNED_OBJECT_ID*>(msg);
        if(!p->dwObjectID||p->dwObjectID>FS_OBJECT_ID_MAX){
            if(state==Spawning)fault(10);
            break;
        }
        if(p->dwObjectID==lead.object||p->dwObjectID==tail.object)break;
        Loader* t=lead.pending && p->dwRequestID==lead.pending?&lead:
                  tail.pending && p->dwRequestID==tail.pending?&tail:nullptr;
        if(!t||state!=Spawning){removeOwned(p->dwObjectID);break;}
        t->pending=0;t->object=p->dwObjectID;t->stream=p->dwRequestID;
        if(SimConnect_RequestDataOnSimObject(sc,t->stream,2,t->object,SIMCONNECT_PERIOD_SIM_FRAME)<0){
            fault(10);break;
        }
        if(lead.object&&(!activeFull||tail.object))phase(Approach);
        break;
    }
    case SIMCONNECT_RECV_ID_SIMOBJECT_DATA:{
        auto* p=static_cast<SIMCONNECT_RECV_SIMOBJECT_DATA*>(msg);
        if(length<40+sizeof(Feedback)||p->dwDefineID!=2||p->dwDefineCount!=6)break;
        Loader& t=p->dwObjectID==lead.object?lead:tail;
        if(!t.object||p->dwObjectID!=t.object||p->dwRequestID!=t.stream)break;
        Feedback f{};
        std::memcpy(&f,&p->dwData,sizeof(f));
        if(!std::isfinite(f.point.lat)||!std::isfinite(f.point.lon)||!std::isfinite(f.point.heading)||
           !std::isfinite(f.altitude)||!std::isfinite(f.pitch)||!std::isfinite(f.bank)){
            t.lastSample=-1;t.updated=false;break;
        }
        t.pose=f;t.lastSample=since;++t.received;
        break;
    }
    case SIMCONNECT_RECV_ID_EXCEPTION: if(running())fault(10);break;
    case SIMCONNECT_RECV_ID_EVENT_OBJECT_ADDREMOVE:{
        auto* e=static_cast<SIMCONNECT_RECV_EVENT*>(msg);
        if(e->uEventID==13&&e->dwData){
            if(e->dwData==lead.object){lead.object=0;fault(13);}
            else if(e->dwData==tail.object){tail.object=0;fault(13);}
        }
        break;
    }
    case SIMCONNECT_RECV_ID_EVENT:
    case SIMCONNECT_RECV_ID_EVENT_FILENAME:{
        auto* e=static_cast<SIMCONNECT_RECV_EVENT*>(msg);
        if(e->uEventID==11)paused=e->dwData!=0;
        if(e->uEventID==10||e->uEventID==12){clear();resetMotion();paused=false;}
        break;
    }
    case SIMCONNECT_RECV_ID_QUIT:
        online=false;sc=0;clear();
#ifdef TUNNER_FS2020
        put(READY,0);put(ISU_SUPPORTED,0);put(A22_SUPPORTED,0);put(INDEPENDENT,0);
#endif
        break;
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
#ifdef TUNNER_FS2020
    if(SimConnect_AddToDataDefinition(sc,3,"PAYLOAD STATION WEIGHT:3","pounds",SIMCONNECT_DATATYPE_FLOAT64)<0||
       SimConnect_AddToDataDefinition(sc,4,"PAYLOAD STATION WEIGHT:4","pounds",SIMCONNECT_DATATYPE_FLOAT64)<0||
       SimConnect_SubscribeToSystemEvent(sc,14,"Frame")<0){
        SimConnect_Close(sc);sc=0;return;
    }
#endif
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
#ifndef TUNNER_FS2020
    num=fsVarsGetUnitId("number");
#endif
    for(int i=0;i<COUNT;i++){
        char n[72]="RR_C17_TUNNER_";std::strcat(n,names[i]);
#ifdef TUNNER_FS2020
        ctrl[i]=register_named_variable(n);
#else
        ctrl[i]=fsVarsRegisterLVar(n);
#endif
        put(Field(i),0);
    }
#ifdef TUNNER_FS2020
    for(int i=0;i<COUNT;i++)if(ctrl[i]<0)return;
#endif
    resetMotion();connect();
}
#ifndef TUNNER_FS2020
extern "C" MSFS_CALLBACK void module_pre_sim_physics_update(float elapsed){
    if(!sc)connect();
    put(ISU_SUPPORTED,online?1:0);put(A22_SUPPORTED,online?1:0);put(INDEPENDENT,online?1:0);put(READY,online?1:0);
    if(online)tick(std::isfinite(elapsed)?limit(elapsed,0,.2):0);
}
#endif
extern "C" MSFS_CALLBACK void module_deinit(){
    clear();put(ISU_SUPPORTED,0);put(A22_SUPPORTED,0);put(INDEPENDENT,0);put(READY,0);if(sc)SimConnect_Close(sc);online=false;sc=0;
}
