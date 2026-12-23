// Standalone RR17 marshaller and read-only apron sampler. Nothing here sets an aircraft SimVar, calls a
// control event, changes a model, or sends an AI waypoint. One client only.
#include <math.h>
#include <string.h>
#include <MSFS/MSFS.h>
#include <MSFS/MSFS_WindowsTypes.h>
#include <MSFS/MSFS_Vars.h>
#include <SimConnect.h>

namespace {
using Spawn = SIMCONNECT_DATA_INITPOSITION;
struct Pose { double lat, lon, alt, pitch, bank, hdg; };
static_assert(sizeof(Pose) == 6*sizeof(double));
constexpr DWORD GroundDefinition=1, Removed=11, Flight=12, Aircraft=13;
constexpr double rad=.017453292519943295, fwd=-18.3, right=4.;
constexpr char title[]="Marshaller_Male_Summer_Indian";
enum Index { Guide, Count };
constexpr const char* fields[] = {"PLANE LATITUDE", "PLANE LONGITUDE", "PLANE ALTITUDE",
                                   "PLANE PITCH DEGREES", "PLANE BANK DEGREES", "PLANE HEADING DEGREES TRUE"};
enum Signal { Native, Active, Mix, Sec, Secure, GuideID, Errors, LastException, LastActor, Vars };
constexpr const char* names[Vars] = {
    "RR17_M1_NATIVE","RR17_M1_ACTIVE","RR17_M1_MIX","RR17_M1_SEC","RR17_M1_SECURE",
    "RR17_M1_MARSHAL_ID","RR17_M1_MARSHAL_ERRORS","RR17_M1_MARSHAL_EXCEPTION",
    "RR17_M1_MARSHAL_LAST_ACTOR"
};
struct Registry {
    FsLVarId sig[Vars], grade, hold;
    FsAVarId pose[6], title, ground, onGround;
    FsUnitId number, degrees, feet, boolean, string;
} reg;
struct Actor {
    DWORD id, request, packet;
    unsigned failures;
    double due, stableAfter;
    bool wanted;
};
struct Retirement {
    DWORD id, packet;
    unsigned tries;
    double due;
};
struct Probe {
    DWORD request, packet;
    double next, deadline, freshUntil, target, output, lat, lon, heading;
};
struct State {
    HANDLE client;
    DWORD serial, errorCount, definitionPacket;
    bool registered, stopped, terrain;
    double time, nextOpen, nextReg;
    Actor actor[Count];
    Probe probe;
    // Saved separately from the live terrain reader. The guide leaves before
    // the crew walks off. This estimate is valid only at the same parked stand.
    struct Hold { bool valid; double lat,lon,heading,target,output; } hold;
    Retirement retired[32];
} state;

bool valid(DWORD id) { return id && id < SIMCONNECT_OBJECT_ID_MAX; }
void put(Signal key, double v) {
    if(state.registered) fsVarsLVarSet(reg.sig[key],reg.number,v);
}
void error(int slot=-1, DWORD ex=0) {
    put(Errors,++state.errorCount);
    put(LastActor,slot);
    if(ex) put(LastException,ex);
}
void publish() { put(GuideID,state.actor[Guide].id); }
void grade(double value) {
    if(state.registered && reg.grade>=0) fsVarsLVarSet(reg.grade,reg.number,value);
}
void heldGrade(double v) {
    if(state.registered && reg.hold>=0) fsVarsLVarSet(reg.hold,reg.number,v);
}
void clearHold() {
    state.hold={};
    heldGrade(0.);
}
bool moved(const Pose& p,double lat,double lon,double heading) {
    return fabs(p.lat-lat)>.000018 || fabs(remainder(p.lon-lon,360.)*cos(p.lat*rad))>.000018 ||
           fabs(remainder(p.hdg-heading,360.))>2.;
}
void resetProbe() {
    state.probe={};
    grade(0.);
}
bool resolve() {
    reg.number=fsVarsGetUnitId("number"); reg.degrees=fsVarsGetUnitId("degrees");
    reg.feet=fsVarsGetUnitId("feet"); reg.boolean=fsVarsGetUnitId("bool");
    reg.string=fsVarsGetUnitId("string");
    reg.title=fsVarsGetAVarId("TITLE"); reg.ground=fsVarsGetAVarId("GROUND ALTITUDE");
    reg.onGround=fsVarsGetAVarId("SIM ON GROUND");
    if(reg.number<0 || reg.degrees<0 || reg.feet<0 || reg.boolean<0 ||
       reg.title<0 || reg.ground<0 || reg.onGround<0) return false;
    for(int i=0;i<6;++i) if((reg.pose[i]=fsVarsGetAVarId(fields[i]))<0) return false;
    for(int i=0;i<Vars;++i) if((reg.sig[i]=fsVarsRegisterLVar(names[i]))<0) return false;
    reg.grade=fsVarsRegisterLVar("RR17_M1_MARSHAL_GRADE");
    reg.hold=fsVarsRegisterLVar("RR17_M1_MARSHAL_GRADE_HOLD");
    state.registered=true;
    clearHold();
    resetProbe();
    publish();
    put(Errors,state.errorCount);
    put(LastException,0);
    put(LastActor,-1);
    return true;
}
bool avar(FsAVarId a,FsUnitId unit,double& out) {
    return fsVarsAVarGet(a,unit,{},&out,FS_OBJECT_ID_USER_AIRCRAFT)==FS_VAR_ERROR_NONE && isfinite(out);
}
bool signal(Signal key,double& out) {
    if(fsVarsLVarGet(reg.sig[key],reg.number,&out)==FS_VAR_ERROR_NONE) return isfinite(out);
    // IDs may be invalidated when the aircraft loads before our connection exists.
    reg.sig[key]=fsVarsRegisterLVar(names[key]);
    return reg.sig[key]>=0 && fsVarsLVarGet(reg.sig[key],reg.number,&out)==FS_VAR_ERROR_NONE && isfinite(out);
}
bool c17() {
    // Every installed Delta base and RR17 8K livery contains C17 in TITLE.
    // Check the user's aircraft, never an AI aircraft, even after a swap.
    char buf[1024]={};
    if(fsVarsAVarBufferGet(reg.title,reg.string,{},buf,sizeof(buf),FS_OBJECT_ID_USER_AIRCRAFT)!=FS_VAR_ERROR_NONE) return false;
    buf[sizeof(buf)-1]=0;
    for(char* p=buf; *p; ++p) if(*p=='C' || *p=='c') {
        const char* q=p+1;
        if(*q=='-' || *q==' ') ++q;
        if(q[0]=='1' && q[1]=='7' && (q[2]<'0' || q[2]>'9')) return true;
    }
    return false;
}
bool snapshot(Pose& out) {
    double val[6];
    for(int i=0;i<6;++i) if(!avar(reg.pose[i],i==2?reg.feet:reg.degrees,val[i])) return false;
    out={val[0],val[1],val[2],val[3],val[4],val[5]};
    return fabs(out.lat)<89.999 && fabs(out.lon)<=180. && fabs(out.alt)<100000. &&
           fabs(out.pitch)<=90 && fabs(out.bank)<=180.01 && fabs(out.hdg)<=360.01;
}
unsigned demand(Pose& base,bool* stand=nullptr) {
    double x,sec,secure;
    if(!signal(Native,x) || x!=1 || !signal(Active,x) || x!=1 ||
       !signal(Mix,x) || x!=1 || !signal(Sec,sec) || sec<0 || sec>254 ||
       !signal(Secure,secure) || (secure!=0 && secure!=1) ||
       !avar(reg.onGround,reg.boolean,x) || x<=.5 || !c17() || !snapshot(base)) return 0;
    if(stand) *stand=true;
    return !secure && sec<254;
}
void maintainHold(bool stand,const Pose& p,double dt) {
    auto& h=state.hold;
    if(!h.valid) return;
    if(!stand || moved(p,h.lat,h.lon,h.heading)) { clearHold(); return; }
    if(h.output!=h.target) {
        h.output+=(h.target-h.output)*(1.-exp(-dt/.43));
        if(fabs(h.output-h.target)<1e-6) h.output=h.target;
        heldGrade(h.output);
    }
}
bool initial(const Pose& p, Spawn& out) {
    out={p.lat,p.lon,p.alt,p.pitch,p.bank,p.hdg,0,0};
    // Delta glTF +X is port (pilot), +Z forward. The guide stands X=-4, Z=-18.3.
    constexpr double yaw=138.;
    double h=p.hdg*rad, s=sin(h), c=cos(h);
    double north=fwd*c-right*s,east=fwd*s+right*c;
    // Local meridian and prime vertical radii for WGS84, including elevation.
    constexpr double a=6378137., e2=.00669437999014;
    double phi=p.lat*rad, w=1.-e2*sin(phi)*sin(phi), n=a/sqrt(w);
    out.Latitude+=north/(n*(1.-e2)/w + p.alt*.3048)/rad;
    out.Longitude+=east/((n+p.alt*.3048)*cos(phi))/rad;
    if(out.Longitude>180.) out.Longitude-=360.;
    if(out.Longitude< -180.) out.Longitude+=360.;
    if(!avar(reg.ground,reg.feet,out.Altitude)) return false;
    out.Pitch=out.Bank=0;
    out.Heading=fmod(p.hdg-yaw+720.,360.);
    out.OnGround=1;
    return true;
}
DWORD packet() {
    DWORD id=0;
    return SUCCEEDED(SimConnect_GetLastSentPacketID(state.client,&id))?id:0;
}
// GROUND ALTITUDE at the stock guide is a single read-only double in metres.
// One request in flight. An unsupported probe never blocks guide operation.
void missedSample() {
    auto& q=state.probe;
    q.request=q.packet=0;
    q.next=state.time+3.;
}
void reading(SIMCONNECT_RECV* msg,DWORD size) {
    if(size<sizeof(SIMCONNECT_RECV_SIMOBJECT_DATA)) return;
    const auto& m=*static_cast<const SIMCONNECT_RECV_SIMOBJECT_DATA*>(msg);
    const auto* raw=reinterpret_cast<const unsigned char*>(msg);
    const auto offset=reinterpret_cast<const unsigned char*>(&m.dwData)-raw;
    if(size<offset+sizeof(double)) return;
    auto& q=state.probe;
    if(!q.request || m.dwRequestID!=q.request || m.dwObjectID!=state.actor[Guide].id ||
       m.dwDefineID!=GroundDefinition || m.dwDefineCount!=1 || m.dwFlags || state.time>q.deadline) return;
    double atGuide,atPlane,bank;
    memcpy(&atGuide,raw+offset,sizeof(atGuide));
    if(!isfinite(atGuide) || !avar(reg.ground,reg.feet,atPlane) || !avar(reg.pose[4],reg.degrees,bank)
       || fabs(bank)>5.) { missedSample(); return; }
    // Positive MSFS bank lowers the port wing. The guide stands to starboard.
    double delta=atGuide-atPlane*.3048-right*sin(bank*rad);
    if(fabs(delta)>2.) { missedSample(); return; }
    q.request=q.packet=0;
    q.target=fmin(.025,fmax(-.025,delta/(-fwd)));
    q.freshUntil=state.time+3.;
    auto& h=state.hold;
    h={true,q.lat,q.lon,q.heading,q.target,h.output};
}
void measure(const Pose& p,double dt) {
    auto& q=state.probe;
    if(!state.terrain || (reg.grade<0 && reg.hold<0)) return;
    if(state.time>=q.freshUntil) {
        if(q.output!=0.) grade(0.);
        q.output=q.target=0.;
    } else if(q.output!=q.target) {
        q.output+=(q.target-q.output)*(1.-exp(-dt/.43));
        if(fabs(q.output-q.target)<1e-6) q.output=q.target;
        grade(q.output);
    }
    if(q.request && state.time>=q.deadline) missedSample();
    if(q.request || state.time<q.next) return;
    // The guide remains on stand. Do not use it as a reference if the aircraft moved.
    if(moved(p,q.lat,q.lon,q.heading)) { q.next=state.time+1.; return; }
    q.request=++state.serial;
    q.next=state.time+1.;
    q.deadline=state.time+1.75;
    if(FAILED(SimConnect_RequestDataOnSimObject(state.client,q.request,GroundDefinition,
            state.actor[Guide].id,SIMCONNECT_PERIOD_ONCE))) { missedSample(); return; }
    q.packet=packet();
}
void retry(Actor& a) {
    resetProbe();
    a.id=a.packet=a.request=0;
    // Keep retrying while requested, without hammering missing stock content.
    if(a.failures<6) ++a.failures;
    a.due=state.time+.5*(1u<<(a.failures-1));
}
void removeOne(Retirement& r) {
    r.packet=0;
    if(++r.tries>4) { error(); r={}; return; }
    if(FAILED(SimConnect_AIRemoveObject(state.client,r.id,++state.serial))) {
        error(); r.due=state.time+.5;
    } else {
        r.packet=packet();
        r.due=0; // never re-delete a successful ID on a timer
    }
}
void retire(DWORD id) {
    if(!valid(id) || !state.client) return;
    Retirement* slot=nullptr;
    for(auto& r:state.retired) {
        if(r.id==id) return;
        if(!r.id && !slot) slot=&r;
    }
    if(!slot) {
        error();
        SimConnect_AIRemoveObject(state.client,id,++state.serial);
        return;
    }
    *slot={id};
    removeOne(*slot);
}
void cancel(int i) {
    auto& a=state.actor[i];
    const DWORD id=a.id;
    a={}; // an in-flight assignment is now stale
    resetProbe();
    if(id) { retire(id); publish(); }
}
void reset() {
    clearHold();
    for(int i=0;i<Count;++i) cancel(i);
    publish();
}
void assign(DWORD req,DWORD id) {
    int index=-1;
    for(int i=0;i<Count;++i) {
        const auto& a=state.actor[i];
        if(valid(id) && a.id==id) return; // duplicate callback
        if(req && req==a.request && !a.id) index=i;
    }
    // The dedicated connection only ever creates the stock guide.
    if(index<0) {
        if(req>100 && req<=state.serial) retire(id);
        return;
    }
    auto& a=state.actor[index];
    if(!valid(id)) { retry(a); error(index); return; }
    Pose p{};
    if(!(demand(p)&(1u<<index))) { a={}; retire(id); return; }
    // A fresh assignment can reuse a previously retired simulator ID.
    for(auto& r:state.retired) if(r.id==id) r={};
    a.id=id;
    a.packet=0;
    a.stableAfter=state.time+3.;
    resetProbe();
    state.probe.next=state.time+.25;
    state.probe.lat=p.lat; state.probe.lon=p.lon; state.probe.heading=p.hdg;
    publish();
}
void failed(const SIMCONNECT_RECV_EXCEPTION& ex) {
    const DWORD pkt=ex.dwSendID;
    if(pkt) {
        for(int i=0;i<Count;++i) {
            auto& a=state.actor[i];
            if(a.packet==pkt) { retry(a); error(i,ex.dwException); return; }
        }
        for(auto& r:state.retired) if(r.packet==pkt) {
            if(ex.dwException==SIMCONNECT_EXCEPTION_UNRECOGNIZED_ID) r={};
            else { r.packet=0; r.due=state.time+.5; }
            error(-1,ex.dwException); return;
        }
        if(pkt==state.definitionPacket) { state.terrain=false; resetProbe(); return; }
        if(pkt==state.probe.packet) { missedSample(); return; }
    }
    error(-1,ex.dwException);
}
void CALLBACK dispatch(SIMCONNECT_RECV* msg,DWORD size,void*) {
    if(!state.client || !msg || size<sizeof(*msg) || state.stopped) return;
    switch(msg->dwID) {
    case SIMCONNECT_RECV_ID_SIMOBJECT_DATA: reading(msg,size); break;
    case SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID:
        if(size>=sizeof(SIMCONNECT_RECV_ASSIGNED_OBJECT_ID)) {
            auto& a=*static_cast<SIMCONNECT_RECV_ASSIGNED_OBJECT_ID*>(msg);
            assign(a.dwRequestID,a.dwObjectID);
        }
        break;
    case SIMCONNECT_RECV_ID_EXCEPTION:
        if(size>=sizeof(SIMCONNECT_RECV_EXCEPTION)) failed(*static_cast<SIMCONNECT_RECV_EXCEPTION*>(msg));
        break;
    case SIMCONNECT_RECV_ID_EVENT_OBJECT_ADDREMOVE:
    case SIMCONNECT_RECV_ID_EVENT_FILENAME:
    case SIMCONNECT_RECV_ID_EVENT:
        if(size>=sizeof(SIMCONNECT_RECV_EVENT)) {
            auto& event=*static_cast<SIMCONNECT_RECV_EVENT*>(msg);
            if(event.uEventID==Removed && valid(event.dwData)) {
                for(auto& r:state.retired) if(r.id==event.dwData) r={};
                for(auto& a:state.actor) if(a.id==event.dwData) { retry(a); publish(); }
            }
            if(event.uEventID==Flight || event.uEventID==Aircraft) {
                reset();
                state.registered=false;
                state.nextReg=state.time+.25;
            }
        }
        break;
    case SIMCONNECT_RECV_ID_QUIT:
        state.stopped=true;
        clearHold();
        resetProbe();
        for(auto& a:state.actor) a={};
        publish();
        break;
    default: break;
    }
}
bool connect() {
    HANDLE conn=0;
    if(FAILED(SimConnect_Open(&conn,"RR17 C17 marshaller",0,0,0,0))) return false;
    state.client=conn;
    state.terrain=SUCCEEDED(SimConnect_AddToDataDefinition(conn,GroundDefinition,
            "GROUND ALTITUDE","meters",SIMCONNECT_DATATYPE_FLOAT64));
    state.definitionPacket=state.terrain?packet():0;
    if(FAILED(SimConnect_SubscribeToSystemEvent(conn,Removed,"ObjectRemoved")) ||
       FAILED(SimConnect_SubscribeToSystemEvent(conn,Flight,"FlightLoaded")) ||
       FAILED(SimConnect_SubscribeToSystemEvent(conn,Aircraft,"AircraftLoaded")) ||
       FAILED(SimConnect_CallDispatch(conn,dispatch,nullptr))) {
        SimConnect_Close(conn); state.client=0; return false;
    }
    return true;
}
void update(int i, bool wanted, Pose& p, double dt) {
    auto& a=state.actor[i];
    if(!wanted) { if(a.wanted) cancel(i); return; }
    a.wanted=true;
    if(!a.id) {
        if(a.due>state.time) return;
        if(a.request) { retry(a); error(i); return; } // timed out, retire delayed assignment later
        Spawn init{};
        if(!initial(p,init)) { a.due=state.time+.25; return; }
        a.request=++state.serial;
        a.due=state.time+15.;
        if(FAILED(SimConnect_AICreateSimulatedObject_EX1(state.client,title,"",init,a.request))) {
            retry(a); error(i);
        } else a.packet=packet();
        return;
    }
    if(state.time>=a.stableAfter) a.failures=0;
    measure(p,dt);
}
}
extern "C" MSFS_CALLBACK void module_init() {
    state={}; state.serial=100;
    resolve();
}
extern "C" MSFS_CALLBACK void module_pre_sim_physics_update(float dt) {
    if(state.stopped || !isfinite(dt) || dt<=0) return;
    state.time+=fmin(dt,1.);
    if(!state.registered && state.time>=state.nextReg) {
        if(!resolve()) state.nextReg=state.time+1.;
    }
    Pose p{};
    bool stand=false;
    const unsigned mask=state.registered?demand(p,&stand):0;
    maintainHold(stand,p,fmin(dt,1.));
    if(!state.client) {
        if(!mask || state.time<state.nextOpen) return;
        if(!connect()) { error(); state.nextOpen=state.time+2; return; }
    }
    for(auto& r:state.retired) if(r.id && r.due && state.time>=r.due) removeOne(r);
    update(Guide,mask!=0,p,fmin(dt,1.));
}
extern "C" MSFS_CALLBACK void module_deinit() {
    if(state.client) {
        if(!state.stopped) reset();
        SimConnect_Close(state.client); // server also reclaims any outstanding requests
        state.client=0;
    }
    state.stopped=true;
}
