// Local C-17 visual objects for MSFS 2024. All distances in metres unless marked ft.
// The aircraft owns the ramp, commands, weights and recall. This module only owns props.
#include <initializer_list>
#include <math.h>
#include <stdio.h>
#include <MSFS/MSFS.h>
#include <MSFS/MSFS_WindowsTypes.h>
#include <MSFS/MSFS_Vars.h>
#include <MSFS/MSFS_Camera.h>
#include <SimConnect.h>
namespace {
using Pose = SIMCONNECT_DATA_INITPOSITION;
constexpr double Rad=0.017453292519943295, Ft=1.0/0.3048, DegM=1.0/111319.49;
constexpr int Count=22, Batches=4;
// A narrow trailing rig appears first. The 9.7 m canopy reaches its full
// span at 3.95-4.11 seconds, when the loads have separated.
// Half the packed assembly's 1.68 m height (box plus deployment bag).
constexpr double PackedCenter=.84;
constexpr double OpenSink=8.00, OpenAge=1.85, InflateTime=2.10;
// Keep the 1.0.14 fall integrator and clock independent of animation timing.
// Only the animation after ground contact is slowed. A late model update
// gets a bounded grace period to reach its last key before the static swap.
constexpr double CollapseTime=2.40, FoldGrace=.45;
// Exact inverse of the aircraft gauge. The first 38 keys include the
// roll to the ramp and all eleven exits, then playback returns to 24 Hz.
constexpr double RollRate=8.0, PairInterval=3.0/RollRate;
double clipTime(double f) { return fmin(f,38.0)/RollRate+fmax(0.0,f-38.0)/24.0; }
constexpr DWORD Paused=1, Flight=2, Removed=3, Position=4, ProbePosition=5, VisualFrame=6;
constexpr DWORD ActiveOnly=4;
constexpr double RecoveryRadiusM=12000;
enum Model { None, Packed, Open, Landed, Probe };
const char* titles[]={"", "RR17 Pallet Packed","RR17 Pallet Chute","RR17 Pallet Ground","RR17 Ground Probe"};
HANDLE client;
DWORD serial=100;
bool prior;
DWORD pauseMask;
unsigned pauseTicks, culls;
FsLVarId pauseFlag, activeTicks, removedCount;
double elapsed, lastFrame;
int current=-1, nextBatch=0;
FsUnitId number, feet, degrees, speed;
FsLVarId running, frame, debit, managed, owned[Count], activeCount, landedCount, clothCount, failures;
FsLVarId lastException,lastSend,lastIndex,lastOp,lastObject,actualFt,expectedFt,
         sampledId,driftCount,writeErrors,visibilityErrors,blockedCount;
FsAVarId latitude, longitude, altitude, heading, ground, vx, vy, vz, wx, wz, pitch;
unsigned errors,drifts,badWrites,badVisibility;
FsLVarId stallCount, packetCount, localCount, queuedCount;
unsigned stalls, packetUses;
FsLVarId pinnedCount, pinTotal, rigFailures, foldingCount, foldTotal, yCorrections;
unsigned rigErrors, folds, corrections;
FsLVarId clothVerified, clothStale, clothUnknown;
FsLVarId foldEchoCount, foldMissCount;
unsigned confirmedFolds, missedFolds;
unsigned verifiedCloth, staleCloth, unknownCloth;
FsLVarId traceSamples, traceHolds, traceRises, traceTargetRises;
struct DescentTrace {
    DWORD id;
    double actual, target;
    unsigned samples, holds, rises, targetRises;
} trace;
int previousLocal, previousQueued;
enum Op { UnknownOp, PropMove, ProbeMove, CreateOp, RemoveOp, DirectMove, ShowOp };
// Track more than one frame of packets. A rejection can arrive after later
// sends or even after a new model has replaced the object it refers to.
struct Sent { DWORD packet,id; Op op; };
Sent recent[2048];
unsigned cursor;
double unknownWindow;
unsigned unknownCount;
bool bypassPackets;
void remember(Op op,DWORD id) {
    DWORD packet=0;
    if(SUCCEEDED(SimConnect_GetLastSentPacketID(client,&packet)) && packet)
        recent[cursor++%2048]={packet,id,op};
}
struct Handle {
    DWORD id, pending;
    Model model, requested;
    double deadline, retry;
    int attempts;
    bool direct, blocked, localFailed, packetFailed, triedAlternate;
    double lastCull;
    int cullStreak;
    double checkAfter, sentFt, lastActual, lastTarget;
    bool hasPose, reported, sampled, usedPacket, visible;
    bool pitchUnsupported;
    double lastPitch;
    double writtenLat, writtenLon;
    bool haveXY, reefKnown, openComplete;
    FsZVarId reefKey, collapseKey;
    bool noVelocity;
    double nextVelocity;
    int mismatches, stillSamples;
    double stillTarget;
};
struct Item {
    Handle prop, probe;
    int lostMoves;
    Pose pos;
    bool started, landed, handed, wasNear, fallback;
    double nextGroundTry, skipStep, owedTime, typicalStep;
    double contactTime, lastFoldProgress;
    bool useReefForFold;
    bool folding, foldComplete, clothChecked, restartedCloth;
    int staleReef, reefPolls;
    double nextReefCheck;
    double exitForward, exitSide, exitDown, alignForward, alignDown;
    double previousStep, olderStep, oldestStep, priorMean, phaseError, exitPitch;
    DWORD waitingId; // Assigned, hidden replacement awaiting its first current pose.
    double age, floorFt, driftX, driftZ, forward, lateral, speedDown;
    double openAt, sink, along, across, pairSpread, probeInterval;
    double nextProbe, nextSample, probeLat, probeLon, probeStart;
    bool samplePending, probeMoved;
};
struct Batch { Item items[Count]; bool inUse, committed; };
Batch batches[Batches];
double get(FsLVarId id) {
    double val=0;
    return fsVarsLVarGet(id, number, &val)==FS_VAR_ERROR_NONE && isfinite(val) ? val : 0;
}
void put(FsLVarId id, double val) { fsVarsLVarSet(id, number, val); }
bool read(FsAVarId id, FsUnitId u, double& v, DWORD target=0) {
    return id!=FS_VAR_INVALID_ID && fsVarsAVarGet(id,u,{},&v,target)==FS_VAR_ERROR_NONE && isfinite(v);
}
double optional(FsAVarId id, FsUnitId u, double fallback, double bound) {
    double v;
    return read(id,u,v) && fabs(v)<=bound ? v : fallback;
}
bool valid(DWORD id) { return id && id < 0xffffff7fu; }
void error();
// Only retry a confirmed failed removal of an object created on this connection.
// A successful call never generates another delete on a timer alone.
struct Retirement { DWORD id, packet; int tries; double due; };
Retirement retirements[Count*Batches*3];
void sendRemoval(Retirement& r) {
    ++r.tries;
    r.packet=0;
    if(FAILED(SimConnect_AIRemoveObject(client,r.id,++serial))) {
        error();
        r.due=elapsed+0.25;
        return;
    }
    r.due=0;
    SimConnect_GetLastSentPacketID(client,&r.packet);
    if(r.packet) recent[cursor++%2048]={r.packet,r.id,RemoveOp};
}
void removeOwned(DWORD id) {
    if(!client || !valid(id)) return;
    for(auto& r:retirements) if(!r.id) {
        r={id,0,0,0};
        sendRemoval(r);
        return;
    }
    if(FAILED(SimConnect_AIRemoveObject(client,id,++serial))) error();
}
void serviceRemovals() {
    for(auto& r:retirements) if(r.id && r.due && r.due<=elapsed) {
        if(r.tries>=4) r={};
        else sendRemoval(r);
    }
}
bool display(DWORD id,bool on) {
    if(!valid(id)) return false;
    auto key=fsVarsGetZVarId("RR17_CARGO_VISIBLE",id);
    if(key==FS_VAR_INVALID_ID) key=fsVarsRegisterZVar("RR17_CARGO_VISIBLE",id);
    if(key!=FS_VAR_INVALID_ID && fsVarsZVarSet(key,number,on?1:0,id)==FS_VAR_ERROR_NONE) return true;
    error(); put(visibilityErrors,++badVisibility); put(lastOp,ShowOp); put(lastObject,id);
    return false;
}
void release(Handle& h) {
    DWORD id=h.id;
    if(id && h.visible && (h.model==Packed || h.model==Open)) display(id,false);
    h={}; // a delayed assignment is now stale, and will be retired in dispatch
    removeOwned(id);
}
void discardWaiting(Item& p) {
    removeOwned(p.waitingId);
    p.waitingId=0;
}
void clear(Batch& b) {
    for(auto& p:b.items){ discardWaiting(p); release(p.prop); release(p.probe); }
    b={};
}
void clearFlags() {
    if(managed!=FS_VAR_INVALID_ID) put(managed,0);
    for(auto id:owned) put(id,0);
}
void reset() {
    for(auto& b:batches) clear(b);
    pauseTicks=culls=stalls=packetUses=0;
    previousLocal=previousQueued=0;
    trace={};
    rigErrors=folds=corrections=0;
    confirmedFolds=missedFolds=0;
    put(foldEchoCount,0); put(foldMissCount,0);
    verifiedCloth=staleCloth=unknownCloth=0;
    for(auto id:{clothVerified,clothStale,clothUnknown}) put(id,0);
    for(auto id:{pinnedCount,pinTotal,rigFailures,foldingCount,foldTotal,yCorrections}) put(id,0);
    for(auto id:{traceSamples,traceHolds,traceRises,traceTargetRises}) put(id,0);
    for(auto id:{stallCount,packetCount,localCount,queuedCount}) put(id,0);
    put(activeTicks,0); put(removedCount,0);
    current=-1; prior=false; lastFrame=0; nextBatch=0;
    clearFlags(); put(activeCount,0); put(landedCount,0); put(clothCount,0);
    for(auto& r:retirements) r={};
    for(auto& r:recent) r={};
    cursor=unknownCount=0; unknownWindow=elapsed; bypassPackets=false;
    put(blockedCount,0); put(sampledId,0); put(actualFt,0); put(expectedFt,0);
}
void error() { put(failures,++errors); }
// INITPOSITION is only used at creation. A moving pallet needs one geographic
// update without reinitializing it or requesting a ground snap.
void rejectMove(Handle& h) {
    put(writeErrors,++badWrites);
    h.packetFailed=true;
    h.direct=true;
    if(h.localFailed) h.blocked=true;
}
// Only the visual module moves these empty props. Some providers can also
// integrate a world velocity between draws. Cancel a measured residual only
// on our own airborne object. Never touch aircraft or terrain helpers.
void stopResidual(Handle& h) {
    if(h.noVelocity || elapsed<h.nextVelocity || !valid(h.id)) return;
    double y;
    if(!read(vy,speed,y,h.id)) { h.nextVelocity=elapsed+.75; return; }
    if(fabs(y)<0.02) { h.nextVelocity=elapsed+.2; return; }
    if(fsVarsAVarSet(vy,speed,{},0,h.id)!=FS_VAR_ERROR_NONE) h.noVelocity=true;
    else put(yCorrections,++corrections);
}
void place(Handle& h,const Pose& pos) {
    if(!valid(h.id) || h.blocked) return;
    const bool probe=h.model==Probe;
    if(!probe) { h.sentFt=pos.Altitude; h.hasPose=true; }
    // The geographic pose always carries the entire descent, even on
    // transport failover. The model rig only opens and folds the cloth.
    const double worldFt=pos.Altitude;
    // Use local writes for both sides of the packed-to-open transition.
    // Only terrain helpers and the fallback path use queued packets.
    for(int attempt=0;attempt<2;++attempt) {
        if(bypassPackets || h.packetFailed) h.direct=true;
        if(h.direct) {
            if(h.localFailed) { h.blocked=true; return; }
            auto set=[&](FsAVarId key,FsUnitId unit,double value) {
                return key!=FS_VAR_INVALID_ID && fsVarsAVarSet(key,unit,{},value,h.id)==FS_VAR_ERROR_NONE;
            };
            // Once spread and drift stop, avoid resetting horizontal position
            // twice per draw. Compare with the last successful write, so tiny
            // increments accumulate. Always write the current height.
            const bool full=h.model!=Open || !h.haveXY;
            auto axis=[&](FsAVarId key,double value,double& last) {
                if(!full && fabs(last-value)<0.001*DegM) return true;
                if(!set(key,degrees,value)) return false;
                last=value;
                return true;
            };
            if(axis(latitude,pos.Latitude,h.writtenLat) && axis(longitude,pos.Longitude,h.writtenLon) &&
               (probe || set(altitude,feet,worldFt))) {
                h.haveXY=true;
                return;
            }
            h.localFailed=true; h.direct=false;
            error(); put(lastOp,DirectMove); put(lastObject,h.id); put(writeErrors,++badWrites);
        } else {
            h.haveXY=false;
            double coords[]={pos.Latitude,pos.Longitude,worldFt};
            const auto op=probe ? ProbeMove : PropMove;
            if(SUCCEEDED(SimConnect_SetDataOnSimObject(client,probe?ProbePosition:Position,h.id,
                             0,1,(probe?2:3)*sizeof(double),coords))) {
                remember(op,h.id);
                if(!probe && !h.usedPacket) {
                    h.usedPacket=true;
                    put(packetCount,++packetUses);
                }
                return;
            }
            error(); put(lastOp,op); put(lastObject,h.id); rejectMove(h);
        }
        if(h.localFailed && (h.packetFailed || bypassPackets)) { h.blocked=true; return; }
    }
}
// Compare to the last submitted pose. The current frame has not been written yet.
// A SimpleObject can move correctly while its reported altitude stays offset.
void checkHeight(Handle& h,double floorFt) {
    if(!valid(h.id) || !h.hasPose || h.blocked || elapsed<h.checkAfter) return;
    h.checkAfter=elapsed+0.35;
    double actual;
    if(!read(altitude,feet,actual,h.id) || (fabs(actual)<0.01 && actual<floorFt-10)) {
        h.sampled=false; h.mismatches=h.stillSamples=0;
        return;
    }
    put(sampledId,h.id); put(actualFt,actual); put(expectedFt,h.sentFt);

    // Model origin, terrain and asynchronous samples can bias height even
    // when motion is smooth. Keep bias telemetry separate from failover.
    // Report once per assigned model, even with intermittent good samples.
    if(fabs(actual-h.sentFt)<12) h.mismatches=0;
    else if(!h.reported && ++h.mismatches>=3) {
        h.reported=true;
        put(driftCount,++drifts);
    }

    // A stale read is not a stall. Require three consecutive stationary
    // intervals while the commanded pose has travelled at least 12 ft.
    // A moving, stepped or noisy sample resets the entire stall window.
    const bool still=h.sampled && h.lastTarget-h.sentFt>1.0 &&
                     fabs(h.lastActual-actual)<0.15 && fabs(actual)>=0.01;
    if(still) {
        if(!h.stillSamples) h.stillTarget=h.lastTarget;
        ++h.stillSamples;
    } else h.stillSamples=0;
    h.lastActual=actual; h.lastTarget=h.sentFt; h.sampled=true;
    if(h.stillSamples<3 || h.stillTarget-h.sentFt<12 ||
       h.triedAlternate || h.packetFailed || h.localFailed || bypassPackets) return;
    h.direct=!h.direct;
    h.triedAlternate=true;
    h.sampled=false; h.stillSamples=0;
    put(stallCount,++stalls);
}
void request(Handle& h, Model wanted, Pose pos, bool refresh=false) {
    if(h.pending && elapsed>=h.deadline) { h.pending=0; error(); h.retry=elapsed+1; }
    // A flying packed pallet on a very low release is distinct from
    // the on-ground packed replacement used if folded cloth is unavailable.
    const bool same=!refresh && h.id && h.model==wanted &&
                    !(wanted==Packed && pos.OnGround && h.hasPose);
    if(h.pending || same || elapsed<h.retry || h.attempts>=4) return;
    h.requested=wanted; h.pending=++serial; h.deadline=elapsed+(pos.OnGround && wanted!=Probe ? 1.25 : 4.0); ++h.attempts;
    if(FAILED(SimConnect_AICreateSimulatedObject_EX1(client,titles[wanted],"",pos,h.pending))) {
        h.pending=0; h.retry=elapsed+1; error();
    } else remember(CreateOp,h.pending);
}
FsZVarId control(const char* name,DWORD id) {
    const auto key=fsVarsGetZVarId(name,id);
    return key==FS_VAR_INVALID_ID ? fsVarsRegisterZVar(name,id) : key;
}
FsZVarId reefControl(DWORD id) {
    return control("RR17_CARGO_REEF",id);
}
void accept(DWORD req, DWORD id) {
    if(!valid(id) || !req) return;
    for(auto& r:retirements) if(r.id==id) r={};
    for(auto& b:batches) if(b.inUse) for(auto& p:b.items) {
        Handle* h = p.prop.pending==req ? &p.prop : (p.probe.pending==req ? &p.probe : nullptr);
        if(!h) continue;
        // Airborne replacements stay invisible until the next placement pass.
        // Leave the outgoing mesh in place while an assignment is in flight.
        if(h==&p.prop && !p.landed) {
            // Seed the hidden model before the first animation evaluation.
            // Recreated and delayed objects join the current stage of deployment.
            if(h->requested==Open) {
                const auto key=reefControl(id);
                const double reef=100*fmin(1.,fmax(0.,1.-(p.age-p.openAt)/InflateTime));
                if(key!=FS_VAR_INVALID_ID) fsVarsZVarSet(key,number,reef,id);
            }
            p.waitingId=id;
            h->pending=0;
            return;
        }
        const DWORD old=h->id;
        if(h==&p.prop && h->requested!=Landed && !display(id,true)) {
            removeOwned(id); h->pending=0; h->retry=elapsed+0.3; return;
        }
        if(old!=id && valid(old) && h->visible && h->model!=Landed) display(old,false);
        h->visible=h==&p.prop;
        h->direct=h==&p.prop && !p.landed;
        h->packetFailed=h->localFailed=h->triedAlternate=false;
        h->blocked=h->usedPacket=false; h->mismatches=h->stillSamples=0; h->checkAfter=elapsed+0.5;
        h->pending=0; h->id=id; h->model=h->requested; h->attempts=0; h->retry=0;
        if(h==&p.probe) {
            p.probeMoved=false; p.samplePending=true; p.nextProbe=0;
        }
        if(h==&p.prop) {
            if(!p.handed) {
                if(current>=0 && &b==&batches[current]) put(owned[&p-b.items],1);
                p.handed=true;
            }
            h->hasPose=false; h->reported=h->sampled=false;
        }
        if(old!=id) removeOwned(old);
        return;
    }
    // This private connection creates only our objects. A cancelled request can arrive late.
    if(req>100 && req<=serial) removeOwned(id);
}
void move(Pose& p,double east,double north);
// The rig is separate from the payload in the deployed model. Zero reef
// means fully open, including on hosts without per-object animation support.
// Always derive inflation from time since this load opened, even on respawn.
void inflate(Handle& h,const Item& p) {
    if(h.model!=Open || h.openComplete || !valid(h.id) || h.blocked) return;
    if(!h.reefKnown) {
        h.reefKey=reefControl(h.id);
        h.reefKnown=true;
        if(h.reefKey==FS_VAR_INVALID_ID) { h.openComplete=true; return; }
    }
    const double fraction=fmin(1.0,fmax(0.0,(p.age-p.openAt)/InflateTime));
    if(fsVarsZVarSet(h.reefKey,number,100*(1-fraction),h.id)==FS_VAR_ERROR_NONE) {
        h.openComplete=fraction>=1;
    } else {
        // A cosmetic fault must not move or remove an airborne load.
        // Finish unreefing and stop animating if that fallback succeeds.
        h.openComplete=fsVarsZVarSet(h.reefKey,number,0,h.id)==FS_VAR_ERROR_NONE;
    }
}
// A successful write does not guarantee the cloth track ran. Poll only near
// full inflation. Allow six missed reports before any corrective swap.
// A persistently reefed model gets one hidden, fully open replacement.
void checkCloth(Item& p) {
    Handle& h=p.prop;
    if(p.clothChecked || h.model!=Open || !valid(h.id) || !h.visible ||
       h.blocked || h.pending || p.waitingId || p.landed ||
       p.age<p.openAt+InflateTime+.1 || p.age<p.nextReefCheck) return;
    p.nextReefCheck=p.age+.20;
    ++p.reefPolls;
    const auto key=fsVarsGetZVarId("RR17_CARGO_REEF_ECHO",h.id);
    double value=0;
    const bool readback=key!=FS_VAR_INVALID_ID &&
        fsVarsZVarGet(key,number,&value,h.id)==FS_VAR_ERROR_NONE &&
        isfinite(value) && value>=1 && value<=101;
    if(readback && value<=1.001) {
        p.clothChecked=true;
        put(clothVerified,++verifiedCloth);
        return;
    }
    p.staleReef=readback ? p.staleReef+1 : 0;
    if(h.reefKnown && h.reefKey!=FS_VAR_INVALID_ID)
        fsVarsZVarSet(h.reefKey,number,0,h.id);
    // A skipped opening evaluation can leave the model frozen in its first,
    // packed pose, including on providers that never expose the echo. Make
    // at most one hidden replacement seeded fully open. Keep the outgoing
    // load until the replacement can move and its visibility is accepted.
    const bool missing=!readback && p.reefPolls>=6;
    if(p.staleReef>=4 || missing) {
        if(missing) {
            if(!p.restartedCloth) put(clothUnknown,++unknownCloth);
        } else put(clothStale,++staleCloth);
        if(!p.restartedCloth && p.pos.Altitude-p.floorFt>25*Ft) {
            p.restartedCloth=true;
            p.staleReef=p.reefPolls=0;
            request(h,Open,p.pos,true);
        } else p.clothChecked=true;
    } else if(p.reefPolls>=6) {
        p.clothChecked=true;
        put(clothUnknown,++unknownCloth);
    }
}
// Packed models pivot at the skid. Rotate about the visual center while
// settling level, independently of the flight path and of later aircraft motion.
void placeAirborne(Handle& h,const Item& p) {
    Pose at=p.pos;
    // Offset the visible pose alone. The native loads have six different
    // centres. Blend out the position and velocity deltas with zero final
    // velocity and acceleration, leaving wind, sink and touchdown independent.
    if(h.model==Packed && !p.landed && p.age<.65) {
        const double u=fmax(0.,p.age/.65), v=1-u;
        const double w=v*v*v*(1+3*u+6*u*u), k=p.age*v*v*v*(1+3*u);
        const double dir=at.Heading*Rad, sn=sin(dir), cs=cos(dir);
        const double along=w*p.alignForward+k*p.exitForward, across=k*p.exitSide;
        move(at,along*sn+across*cs,along*cs-across*sn);
        at.Altitude=fmax(p.floorFt,at.Altitude-Ft*(w*p.alignDown+k*p.exitDown));
    }
    if(h.model==Packed && valid(h.id) && !h.blocked && !h.pitchUnsupported &&
       (p.age<0.60 || h.lastPitch!=0)) {
        const double t=fmin(p.age/0.60,1.0);
        // Continue the last native pitch rate before gently levelling.
        const double angle=fmax(-45.,fmin(45.,(1-t)*(1-t)*
            (p.exitPitch*(1+2*t)-93.92965*.60*t)));
        auto tilt=[&](double value) {
            return pitch!=FS_VAR_INVALID_ID &&
                fsVarsAVarSet(pitch,degrees,{},value,h.id)==FS_VAR_ERROR_NONE;
        };
        if(tilt(angle)) h.lastPitch=angle;
        else {
            // Some SimpleObject providers only accept geographic position.
            // A rejected cosmetic write must not trigger position failover.
            h.pitchUnsupported=true;
            if(h.lastPitch!=0 && tilt(0)) h.lastPitch=0;
        }
    }
    if(h.model==Packed && h.lastPitch!=0) {
        const double a=h.lastPitch*Rad, ahead=-PackedCenter*sin(a), dir=at.Heading*Rad;
        move(at,ahead*sin(dir),ahead*cos(dir));
        at.Altitude+=PackedCenter*(1-cos(a))*Ft;
    }
    if(valid(h.id) && !h.blocked) stopResidual(h);
    place(h,at);
    inflate(h,p);
}
// Commit one model change at its actual pose. A rejected display switch
// must leave the previous model active, never leave two visible.
bool reveal(Item& p) {
    if(!p.waitingId) return false;
    Handle& h=p.prop;
    Handle fresh{};
    fresh.id=p.waitingId;
    fresh.model=fresh.requested=h.requested;
    fresh.direct=true;
    fresh.checkAfter=elapsed+0.5;
    fresh.cullStreak=h.cullStreak;
    fresh.lastCull=h.lastCull;
    p.waitingId=0;
    placeAirborne(fresh,p);
    if(fresh.blocked && h.visible && h.model==Open && fresh.model==Open) {
        // A recovery object must prove it can move before taking ownership.
        removeOwned(fresh.id);
        return false;
    }
    if(!fresh.blocked) {
        // Never have two visibility switches on at the same time.
        const bool swap=h.visible && valid(h.id);
        if(swap && !display(h.id,false)) {
            removeOwned(fresh.id);
            h.retry=elapsed+0.3;
            return false;
        }
        if(!display(fresh.id,true)) {
            if(swap) h.visible=display(h.id,true);
            removeOwned(fresh.id);
            h.retry=elapsed+0.3;
            return false;
        }
        h.visible=false;
        fresh.visible=true;
    }
    release(h);
    h=fresh;
    if(h.visible && !p.handed) {
        if(current>=0) {
            auto& b=batches[current];
            for(int i=0;i<Count;++i) if(&b.items[i]==&p) put(owned[i],1);
        }
        p.handed=true;
    }
    return true; // Already wrote this frame.
}
void advanceCargo(double dt,bool run);
void CALLBACK dispatch(SIMCONNECT_RECV* data, DWORD bytes, void*) {
    if(!data || bytes<sizeof(*data)) return;
    if(data->dwID==SIMCONNECT_RECV_ID_EVENT_FRAME && bytes>=sizeof(SIMCONNECT_RECV_EVENT_FRAME)) {
        const auto& e=*(SIMCONNECT_RECV_EVENT_FRAME*)data;
        // Frame still runs during Active Pause. Only that exact mask can
        // advance existing loads here. Do not drive the aircraft or the ramp.
        if(client && pauseMask==ActiveOnly && e.uEventID==VisualFrame &&
           isfinite(e.fFrameRate) && e.fFrameRate>0) {
            const double step=fmin(0.25,1.0/e.fFrameRate);
            elapsed+=step;
            serviceRemovals();
            advanceCargo(step,false);
            if((++pauseTicks%30)==1) put(activeTicks,pauseTicks);
        }
        return;
    }
    if(data->dwID==SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID && bytes>=sizeof(SIMCONNECT_RECV_ASSIGNED_OBJECT_ID)) {
        auto* a=(SIMCONNECT_RECV_ASSIGNED_OBJECT_ID*)data;
        accept(a->dwRequestID,a->dwObjectID);
    } else if(data->dwID==SIMCONNECT_RECV_ID_EXCEPTION) {
        error();
        if(bytes>=sizeof(SIMCONNECT_RECV_EXCEPTION)) {
            const auto& ex=*(SIMCONNECT_RECV_EXCEPTION*)data;
            const DWORD packet=ex.dwSendID;
            put(lastException,ex.dwException); put(lastSend,packet); put(lastIndex,ex.dwIndex);
            put(lastOp,UnknownOp); put(lastObject,0);
            bool matched=false;
            if(packet) for(auto& s:recent) if(s.packet==packet) {
                matched=true;
                put(lastOp,s.op); put(lastObject,s.id);
                if(s.op==PropMove || s.op==ProbeMove) {
                    for(auto& b:batches) if(b.inUse) for(auto& p:b.items) {
                        Handle& h=s.op==ProbeMove ? p.probe : p.prop;
                        if(h.id==s.id) rejectMove(h);
                    }
                }
                s={}; break;
            }
            // Some providers return UNKNOWN_SENDID. Avoid a flood even if
            // a burst of errors cannot be associated with individual IDs.
            if(!matched) {
                if(elapsed-unknownWindow>1) { unknownCount=0; unknownWindow=elapsed; }
                if(++unknownCount>=16) bypassPackets=true;
            }
            if(packet) for(auto& r:retirements) if(r.id && r.packet==packet) {
                r.packet=0;
                r.due=elapsed+0.25;
            }
        }
    } else if((data->dwID==SIMCONNECT_RECV_ID_EVENT || data->dwID==SIMCONNECT_RECV_ID_EVENT_FILENAME ||
               data->dwID==SIMCONNECT_RECV_ID_EVENT_OBJECT_ADDREMOVE) && bytes>=sizeof(SIMCONNECT_RECV_EVENT)) {
        auto* e=(SIMCONNECT_RECV_EVENT*)data;
        if(e->uEventID==Paused) { pauseMask=e->dwData; put(pauseFlag,pauseMask); }
        if(e->uEventID==Flight) { reset(); pauseMask=0; put(pauseFlag,0); }
        if(e->uEventID==Removed && valid(e->dwData)) {
            for(auto& r:retirements) if(r.id==e->dwData) r={};
            for(auto& b:batches) if(b.inUse) for(auto& p:b.items) {
                if(p.waitingId==e->dwData) p.waitingId=0;
                for(auto* h : {&p.prop,&p.probe}) if(h->id==e->dwData) {
                    // Only a currently assigned ID reaches this point. Normal
                    // swaps drop the ID before the removal notification.
                    h->id=0; h->model=None; h->hasPose=h->visible=false;
                    if(h==&p.prop) {
                        put(removedCount,++culls);
                        if(elapsed-h->lastCull>8) h->cullStreak=0;
                        h->lastCull=elapsed;
                        // Repair a single visibility loss on the next update. A
                        // repeatedly culled model still backs off to four seconds.
                        h->retry=elapsed+(h->cullStreak ? .25*(1u<<h->cullStreak) : 0.);
                        if(h->cullStreak<4) ++h->cullStreak;
                    } else h->retry=elapsed+2;
                }
            }
        }
    }
}
void move(Pose& p,double east,double north) {
    p.Latitude=fmin(89.99999,fmax(-89.99999,p.Latitude+north*DegM));
    p.Longitude+=east*DegM/fmax(0.00001,cos(p.Latitude*Rad));
    if(p.Longitude>180) p.Longitude-=360;
    if(p.Longitude< -180) p.Longitude+=360;
}
bool near(const Pose& p,double lat,double lon) {
    const double dlon=fmin(fabs(p.Longitude-lon),360-fabs(p.Longitude-lon));
    const double north=p.Latitude-lat, east=dlon*cos(p.Latitude*Rad);
    constexpr double radius=RecoveryRadiusM*DegM;
    return north*north+east*east<=radius*radius;
}
// Release is the sole point where a pallet inherits any aircraft pose or motion.
// These offsets line up with the exit of the existing 24 fps model animation.
bool detach(Item& p,int i,double late) {
    Pose& at=p.pos;
    if(!read(latitude,degrees,at.Latitude) || !read(longitude,degrees,at.Longitude) ||
       !read(altitude,feet,at.Altitude) || !read(heading,degrees,at.Heading) ||
       !read(ground,feet,p.floorFt) || fabs(at.Latitude)>90 || fabs(at.Longitude)>180 ||
       at.Altitude<=p.floorFt || at.Altitude>100000) return false;
    const double dir=at.Heading*Rad, sn=sin(dir), cs=cos(dir), side=i%2 ? 1 : -1;
    const double east=optional(vx,speed,0,320), north=optional(vz,speed,0,320);
    const double ahead=east*sn+north*cs, cross=east*cs-north*sn;
    const double up=optional(vy,speed,0,45);
    const double theta=optional(pitch,degrees,0,45)*Rad;
    const double ct=cos(theta), st=sin(theta);
    p.exitPitch=fmax(-45.0,fmin(20.0,theta/Rad-26.25));
    // Sampled skid origins and visible-center velocities, both interior LODs.
    // Native centre heights repeat every six slots. Rates below are at
    // the gauge's actual 8 keys/s and a .69 m reference arm.
    static constexpr double heights[]={.7723,.9023,.8773,.8273,.6573,.4973};
    const double h=heights[i%6];
    static constexpr double exitZ[]={21.166,21.836,22.496,23.137,23.767,24.411,
                                     25.056,25.715,26.353,27.000,27.657};
    static constexpr double aftRate[]={19.57115,20.72653,21.86403,22.96991,24.05536,
        25.16544,26.27739,27.41409,28.51497,29.62965,30.76276};
    const double z=exitZ[i/2]+0.3415, y=3.097-0.6927;
    const double dz=h*sin(26.24937*Rad)-.3415, dy=3.09738-h*cos(26.24937*Rad)-y;
    p.alignForward=-(dz*ct+dy*st);
    // Preserve the .15 trajectory datum while matching the full packed
    // assembly (including the stowed canopy) at separation.
    p.alignDown=dy*ct-dz*st+(PackedCenter-.69);
    const double aft=z*ct+y*st;
    move(at,side*0.887*cs-aft*sn-late*east,-side*0.887*sn-aft*cs-late*north);
    at.Altitude-=Ft*(y*ct-z*st+0.69+late*up);
    at.Altitude=fmax(at.Altitude,p.floorFt);
    // The ramp supplies the first velocity. Let the aircraft pull farther
    // ahead as the load leaves its slipstream, before the lines extend.
    p.forward=fmax(0,ahead)*0.56;
    p.lateral=side*4.5;
    p.speedDown=3.1;
    const double aftSpeed=(aftRate[i/2]+(h-.69)*1.4703)*RollRate/8;
    const double downRate=(6.37550+(h-.69)*.7250)*RollRate/8;
    // Match the slope of the last native key without carrying a reference
    // to the aircraft into the descent. Bound unusual attitudes and sideslip.
    p.exitForward=fmax(-40.0,fmin(20.0,ahead-aftSpeed*ct-downRate*st-p.forward));
    p.exitSide=fmax(-4.5,fmin(8.0,side*cross+.09246*RollRate/8-4.5))*side;
    p.exitDown=fmax(-2.95,fmin(16.25,downRate*ct-aftSpeed*st-up-p.speedDown));
    // Keep both ramp slots on their original keys. Stagger only once clear.
    // Fixed per-load values avoid per-frame jitter and keep repeated runs testable.
    const int pair=i/2, seed=pair+11*current;
    const double phase=seed*2.3999632297;
    const bool first=(side<0)==(sin(phase+0.9)>0);
    p.openAt=OpenAge+(first ? 0 : 0.11)+0.025*(1+sin(phase+0.65*side));
    p.sink=OpenSink+0.075*side*cos(phase+0.5);
    // Keep lanes offset fore/aft, with little compression between neighbours.
    // Different amounts of outward drift on the two sides break up the
    // rows. Select the offsets once so a changed render rate cannot add noise.
    const double lane=phase+side*1.18;
    p.along=side*2.60+1.00*sin(phase*0.49+side);
    p.across=side*(6.75+4.70*sin(lane)+1.45*cos(phase*0.57-side));
    p.probeInterval=0.20+0.055*(1+cos(phase+side));
    // Start high-drop helpers after the last pair starts streaming. Place
    // each pair's second request midway between adjacent pairs.
    p.probeStart=10*PairInterval+OpenAge+0.45+(side>0 ? PairInterval*.5 : 0);
    p.driftX=optional(wx,speed,0,75); p.driftZ=optional(wz,speed,0,75);
    // In a tailwind the earlier canopies can drift into the next pair.
    // Add a small, bounded fore/aft separation only when space is tight.
    const double relative=ahead-p.driftX*sn-p.driftZ*cs;
    const double pairTime=PairInterval;
    p.pairSpread=(pair-5)*fmin(1.80,fmax(0.0,11.70-(pairTime-0.006)*relative));
    // At lower relative speeds a tailwind can close up adjacent rows by
    // touchdown. Add a gradual fore/aft fan centered on the middle pair.
    p.along+=(pair-5)*fmin(3.00,fmax(0.0,15.25-pairTime*relative));
    p.started=true;
    return true;
}
// A SimpleObject can report invalid ground altitude. Sample a grounded helper
// under the pallet instead, then let MSFS snap the resting model to the surface.
void terrain(Item& p) {
    const double clearance=p.pos.Altitude-p.floorFt;
    const bool low=clearance<60;
    if(p.age<0.25 && !low) return;
    // Avoid creating 22 extra ground vehicles during a high-altitude release.
    // Never postpone a low drop, an existing sample, or a terrain retry.
    if(!p.probe.id && !p.probe.pending && !p.probe.attempts &&
       !p.probeMoved && clearance>400 && p.age<p.probeStart) return;
    Pose here=p.pos; here.OnGround=1; here.Altitude=p.floorFt;
    request(p.probe,Probe,here);
    if(!p.probe.id) return;
    // Sampling the same location every frame below 60 ft was expensive.
    // Read after the previous relocation, then refresh as the load drifts.
    // Give a stationary helper periodic rechecks for scenery updates.
    if(p.samplePending || elapsed>=p.nextSample) {
        p.samplePending=false;
        double terrainFt=0, helperFt=0;
        const bool hasFloor=read(ground,feet,terrainFt,p.probe.id) && terrainFt>=-1600 && terrainFt<31000;
        const bool hasHelper=read(altitude,feet,helperFt,p.probe.id) && helperFt>=-1600 && helperFt<31000;
        // Some SimObjects report 0 even at elevated airports. Prefer the
        // on-ground helper there, but accept sea level when both agree.
        if(hasFloor || hasHelper) {
            double v=hasFloor ? terrainFt : helperFt;
            if(hasHelper && fabs(v)<0.01 && fabs(helperFt)>3) v=helperFt;
            if(fabs(v)>0.01 || fabs(p.floorFt)<5 || (hasFloor && hasHelper && fabs(helperFt)<1)) {
                p.floorFt=v;
            }
        }
        p.nextSample=elapsed+0.75;
    }
    if(elapsed<p.nextProbe) return;
    const double north=(here.Latitude-p.probeLat)/DegM;
    const double east=(here.Longitude-p.probeLon)*cos(here.Latitude*Rad)/DegM;
    const double distance2=east*east+north*north;
    // A few more samples when crossing steep terrain quickly. Don't turn
    // that into 22 simultaneous bursts of duplicate queries on level ground.
    const bool final=p.pos.Altitude-p.floorFt<10;
    if(p.probeMoved && distance2<(final?0.01:0.09)) return;
    place(p.probe,here);
    p.probeLat=here.Latitude; p.probeLon=here.Longitude; p.probeMoved=true;
    p.samplePending=true;
    const double drift=fmax(fabs(p.driftX),fabs(p.driftZ));
    p.nextProbe=elapsed+(final ? 0.085 : low ? fmin(p.probeInterval,1.5/fmax(1.0,drift)) : 0.33);
}
void fall(Item& p,double dt) {
    const double dir=p.pos.Heading*Rad, sn=sin(dir),cs=cos(dir);
    // Apply differences of a smooth bounded offset. No positional jumps,
    // ongoing acceleration or drift that accumulates with the frame count.
    auto smooth=[](double t) {
        const double x=fmin(1.0,fmax(0.0,t));
        return x*x*(3-2*x);
    };
    const double start=p.age;
    while(dt>0) {
        double step=fmin(dt,0.04);
        p.age+=step; dt-=step;
        // Visual easing for free fall, canopy opening and drift. No later
        // heading, roll, altitude or speed updates from the player's aircraft.
        const double t=fmin(1.0,fmax(0.0,(p.age-0.65)/0.95));
        const double fill=t*t*(3-2*t);
        // A later opening alone would increase peak vertical speed. Ease the
        // initial drop with extraction drag and blend into the existing sink
        // rate over the full animation. Use the midpoint of each substep.
        constexpr double extractionDrag=0.65;
        const double brake=smooth((p.age-0.5*step-p.openAt+0.15)/(InflateTime+0.15));
        const double drag=extractionDrag+(9.81/p.sink-extractionDrag)*brake;
        const double gain=(9.81/drag-p.speedDown);
        const double impulse=1-exp(-drag*step);
        const double drop=p.speedDown*step+gain*(step-impulse/drag);
        p.speedDown+=gain*impulse;
        p.forward*=exp(-(0.36+1.22*fill)*step);
        p.lateral*=exp(-(0.17+0.95*fill)*step);
        move(p.pos,step*(p.forward*sn+p.lateral*cs+p.driftX*fill),
                   step*(p.forward*cs-p.lateral*sn+p.driftZ*fill));
        p.pos.Altitude-=drop*Ft;
    }
    // Ease extra separation in as the canopy fills. With the smoothstep
    // difference this adds at most 1.39 m/s sideways over fourteen seconds.
    const double d=smooth((p.age-2.4)/14.0)-smooth((start-2.4)/14.0);
    const double split=p.pairSpread*(smooth((p.age-0.2)/1.95)-smooth((start-0.2)/1.95));
    if(d || split) move(p.pos,(split+d*p.along)*sn+d*p.across*cs,
                              (split+d*p.along)*cs-d*p.across*sn);
}
// The ground mesh cannot be assumed to exist at the moment it is requested.
// Set the LAST pose on the airborne rig, let the cloth settle, then hold its
// folded endpoint until accept() receives the static ground object's ID.
void beginFold(Item& p) {
    Handle& h=p.prop;
    discardWaiting(p);
    h.pending=0; h.retry=0; h.attempts=0;
    if(!h.visible || !valid(h.id) || h.blocked) { release(h); return; }
    placeAirborne(h,p);
    if(h.blocked) { release(h); return; }
    if(h.model!=Open || p.age<p.openAt+InflateTime) return; // No full dome on a low drop.
    h.collapseKey=control("RR17_CARGO_COLLAPSE",h.id);
    // An unavailable collapse channel should not make a flying dome pop
    // straight into a static pile. Negative reef is a separate ground-only
    // domain. The airborne fraction is always in the original [0,100].
    if(h.collapseKey==FS_VAR_INVALID_ID ||
       fsVarsZVarSet(h.collapseKey,number,0,h.id)!=FS_VAR_ERROR_NONE) {
        p.useReefForFold=true;
        put(rigFailures,++rigErrors);
    }
    p.folding=true;
    p.contactTime=elapsed;
    put(foldTotal,++folds);
}
bool advanceFold(Item& p) {
    Handle& h=p.prop;
    if(!p.folding) return false;
    if(h.model==Open && valid(h.id) && h.visible && !h.blocked) {
        const double age=elapsed-p.contactTime;
        if(age<=0) return true;
        stopResidual(h);
        // Read back the last *evaluated* animation value. Successful WASM
        // writes alone say nothing about a distant model's animation rate.
        const auto echo=fsVarsGetZVarId("RR17_CARGO_FOLD_ECHO",h.id);
        double value=0;
        if(echo!=FS_VAR_INVALID_ID &&
           fsVarsZVarGet(echo,number,&value,h.id)==FS_VAR_ERROR_NONE &&
           isfinite(value) && value>1 && value<=101)
            p.lastFoldProgress=fmax(p.lastFoldProgress,value-1);
        if(p.foldComplete && p.lastFoldProgress>=99.99) {
            put(foldEchoCount,++confirmedFolds);
        } else if(age<=CollapseTime+FoldGrace || !p.foldComplete) {
            const double fraction=fmin(1.,age/CollapseTime);
            const double progress=100*fraction;
            // Some hosts acknowledge writes without animating a new variable.
            // Mirror each touchdown pose on the existing opening control.
            // Waiting for a stall and then dropping the mirror on the first
            // good echo would produce a repeating hold-and-catch-up cycle.
            bool written=false;
            if(!p.useReefForFold) {
                written=fsVarsZVarSet(h.collapseKey,number,progress,h.id)==FS_VAR_ERROR_NONE;
                if(!written) {
                    p.useReefForFold=true;
                    put(rigFailures,++rigErrors);
                }
            }
            if(h.reefKnown && h.reefKey!=FS_VAR_INVALID_ID) {
                const bool alternate=fsVarsZVarSet(h.reefKey,number,-progress,h.id)==FS_VAR_ERROR_NONE;
                written=written || alternate;
            }
            if(written) {
                p.foldComplete=fraction>=1;
                return true;
            }
            put(foldMissCount,++missedFolds);
        } else put(foldMissCount,++missedFolds);
    }
    p.folding=false;
    return false;
}
void settle(Item& p,bool nearby) {
    // Keep the folded rig during the request. Fall back to a plain
    // grounded pallet on timeouts, with a later retry for the cloth.
    auto& h=p.prop;
    if(h.model==Landed || (!nearby && !h.id && !h.pending && !p.wasNear)) return;
    if(h.pending && elapsed>=h.deadline) {
        h.pending=0;
        error();
        h.retry=0;
        if(h.requested==Landed) {
            p.fallback=true;
            p.nextGroundTry=elapsed+3;
            h.attempts=0;
        }
    }
    if(h.pending) return;
    if(p.fallback && elapsed>=p.nextGroundTry) {
        p.fallback=false; h.attempts=0; h.retry=0;
    }
    if(!p.fallback) {
        if(elapsed<h.retry) return;
        h.attempts=0;
        request(h,Landed,p.pos);
        if(h.pending) return;
        p.fallback=true;
        p.nextGroundTry=elapsed+3;
        h.attempts=0; h.retry=0;
    }
    // Do not retire the folded model on rejection. The same assignment
    // handoff applies to both the normal ground mesh and its fallback.
    if((!h.id || h.model==Open || h.hasPose) && h.attempts<3)
        request(h,Packed,p.pos);
}
void update(Item& p,double dt,bool nearby) {
    if(nearby && !p.wasNear) {
        p.fallback=false;
        p.prop.attempts=0; p.prop.retry=0;
        p.probe.attempts=0; p.probe.retry=0;
    }
    if(!p.landed) {
        // Leave ramp pitch and exit on the exact gauge clock. Smooth both
        // the streaming stage and the descent, before any canopy is visible.
        if(p.age>=0.65 && dt>0) {
            if(p.typicalStep<=0) p.typicalStep=dt;
            const double mean=p.typicalStep;
            const double budget=dt+p.owedTime;
            const double cap=fmin(2.10*mean,fmax(0.045,1.28*mean));
            // Use spare time on short frames first. A single long frame
            // must not inflate the recovery speed on the following frames.
            const double repay=0.22*mean+fmax(0.0,mean-dt);
            // Skip a single outlier. If slow frames persist while time is
            // owed, adapt to the new cadence instead of clipping every tick.
            if(dt<=3.0*mean || p.owedTime>0)
                p.typicalStep+=0.20*(fmin(dt,3.0*mean)-mean);
            dt=fmax(budget-0.5,fmin(budget,fmin(cap,dt+repay)));
            p.owedTime=budget-dt;

            // Cascade two- and three-frame means. Both alternating and
            // repeating three-frame hitches otherwise get through the cap.
            // Return the exact signed time difference without a catch-up jump.
            if(p.previousStep>0) {
                const double mean4=(dt+2*(p.previousStep+p.olderStep)+p.oldestStep)/6;
                const bool steady=fabs(dt-p.previousStep)<1e-5 && fabs(dt-p.olderStep)<1e-5 &&
                                  fabs(dt-p.oldestStep)<1e-5;
                // Dampen irregular bursts longer than three frames as well.
                // Filter the transition to a new cadence, but reconcile all
                // accumulated phase once the draw interval stabilises.
                if(p.priorMean<=0) p.priorMean=p.previousStep;
                p.priorMean+=0.32*(mean4-p.priorMean);
                const double repayPhase=p.phaseError*(steady ? .38 : .045);
                const double correction=fmax(-.12*p.priorMean,fmin(.12*p.priorMean,repayPhase));
                const double step=fmin(fmax(dt,cap),p.priorMean+correction);
                p.phaseError+=dt-step;
                p.oldestStep=p.olderStep;
                p.olderStep=p.previousStep;
                p.previousStep=dt;
                dt=step;
            } else p.oldestStep=p.olderStep=p.previousStep=dt;
        } else if(dt>0) {
            // Estimate cadence during exit without filtering that trajectory.
            p.typicalStep=p.typicalStep>0 ? 0.80*p.typicalStep+0.20*dt : dt;
        }
        fall(p,dt);
        // A camera change during the deferred start must not cancel the
        // original terrain sample. Once sampled, preserve normal cull rules.
        if(nearby || p.probe.id || p.probe.pending ||
           (!p.probeMoved && !p.probe.attempts && !p.probe.lastCull)) terrain(p);
        if(p.pos.Altitude<=p.floorFt) {
            p.pos.Altitude=p.floorFt;
            p.pos.OnGround=1;
            p.landed=true;
            release(p.probe);
            // Cancel any delayed in-air assignment. The stale callback path
            // retires its hidden object without replacing the settled one.
            const bool hadProp=p.prop.id || p.prop.pending || p.waitingId;
            beginFold(p);
            if(hadProp) p.wasNear=true;
        }
    }
    if(p.landed) {
        if(!advanceFold(p)) settle(p,nearby);
    } else {
        const Model desired=p.age>=p.openAt ? Open : Packed;
        // Warm the hidden chute while the visible packed crate keeps moving.
        // A delayed assignment never restarts the opening or freezes the crate.
        const bool warm=desired==Packed && p.age>=p.openAt-.18 &&
                        p.prop.model==Packed && p.prop.visible && !p.prop.blocked;
        const bool waitingOpen=p.waitingId && p.prop.requested==Open;
        if(p.waitingId && p.prop.requested!=desired && !(warm && waitingOpen)) {
            discardWaiting(p);
            p.prop.attempts=0;
        }
        const bool placed=p.waitingId && p.prop.requested==desired && reveal(p);
        if(!p.waitingId && p.lostMoves<2 && (nearby || p.prop.id || p.prop.pending || !p.handed))
            request(p.prop,warm ? Open : desired,p.pos);
        checkHeight(p.prop,p.floorFt);
        if(p.prop.blocked && p.prop.id) {
            // If both transports fail, don't leave a stranded canopy visible.
            // Allow a replacement, then wait for the independent ground swap.
            release(p.prop);
            p.prop.retry=elapsed+0.5;
            ++p.lostMoves;
        }
        // Always write on the selected clock, including at low frame rates.
        if(p.prop.id && !placed) placeAirborne(p.prop,p);
        checkCloth(p);
    }
    p.wasNear=nearby;
}
void begin() {
    // The native pallet and parachute tracks stop at each ramp exit during
    // a managed drop. Without this switch the original animation owns it all.
    if(managed==FS_VAR_INVALID_ID || fsVarsLVarSet(managed,number,1)!=FS_VAR_ERROR_NONE ||
       get(managed)<0.5) {
        clearFlags(); error(); return;
    }
    current=nextBatch;
    nextBatch=(nextBatch+1)%Batches;
    clear(batches[current]);
    batches[current].inUse=true;
    for(auto id:owned) put(id,0);
}
void finish() {
    if(current>=0 && !batches[current].committed) {
        clear(batches[current]);
        put(activeCount,0);
        put(landedCount,0);
        put(clothCount,0);
    }
    // A committed drop can skip a key after a gauge reset or missing pose.
    if(current>=0) for(auto& p:batches[current].items) if(!p.started) {
        discardWaiting(p); release(p.prop);
    }
    current=-1;
    clearFlags();
}
// One diagnostic read per draw near the ground. Compare changes on the
// same object, not absolute altitude. Never feed readback into motion.
void traceDescent(const Handle& h) {
    double actual;
    if(!read(altitude,feet,actual,h.id) || fabs(actual)<0.01) {
        trace.id=0;
        return;
    }
    if(trace.id==h.id) {
        const double commanded=trace.target-h.sentFt;
        const double reported=trace.actual-actual;
        if(commanded<-.1) put(traceTargetRises,++trace.targetRises);
        if(commanded>.04) {
            if(fabs(reported)<.01) put(traceHolds,++trace.holds);
            if(reported<-.1) put(traceRises,++trace.rises);
            ++trace.samples;
        }
    }
    trace.id=h.id;
    trace.actual=actual;
    trace.target=h.sentFt;
}
void advanceCargo(double dt,bool run) {
    bool traced=false;
    int air=0,down=0,cloth=0,blocked=0,local=0,queued=0,folding=0;
    bool any=false, planeValid=false, cameraChecked=false, cameraValid=false;
    double lat=0,lon=0;
    FsCameraData camera{};
    for(auto& b:batches) if(b.inUse) {
        if(!any) {
            planeValid=read(latitude,degrees,lat) && read(longitude,degrees,lon);
            any=true;
        }
        for(auto& p:b.items) if(p.started) {
            bool nearby=planeValid && near(p.pos,lat,lon);
            // One read at most when the aircraft is distant. Use the same
            // proximity rule before and after removals to preserve backoff.
            // Never acquire or move the camera.
            if(!nearby) {
                if(!cameraChecked) {
                    cameraChecked=true;
                    cameraValid=fsCameraGet(FS_POSITION_REFERENTIAL_WORLD,&camera) &&
                        camera.positionReferential==FS_POSITION_REFERENTIAL_WORLD &&
                        fabs(camera.position.x)<=90 && fabs(camera.position.y)<=180;
                }
                nearby=cameraValid && near(p.pos,camera.position.x,camera.position.y);
            }
            if(!traced && !p.landed && p.prop.model==Open && p.prop.visible &&
               p.prop.hasPose && p.age>4 && p.pos.Altitude-p.floorFt<150) {
                traceDescent(p.prop);
                traced=true;
            }
            update(p,fmax(0,dt-p.skipStep),nearby);
            p.skipStep=0;
            if(p.prop.model==Landed && p.prop.id) ++cloth;
            if(!p.landed && (p.lostMoves>=2 || p.probe.blocked)) ++blocked;
            if(p.folding && p.prop.id) ++folding;
            if(p.landed) ++down;
            else {
                ++air;
                if(p.prop.id && !p.prop.blocked) {
                    if(p.prop.direct) ++local; else ++queued;
                }
            }
        }
    }
    if(!traced && trace.id) { put(traceSamples,trace.samples); trace.id=0; }
    if(traced && (trace.samples%16)==0) put(traceSamples,trace.samples);
    if(local!=previousLocal) { put(localCount,local); previousLocal=local; }
    if(queued!=previousQueued) { put(queuedCount,queued); previousQueued=queued; }
    if(any || run) {
        // Retain legacy counters at zero so existing telemetry can identify this mode.
        if(get(pinnedCount)!=0) put(pinnedCount,0);
        if(get(foldingCount)!=folding) put(foldingCount,folding);
        if(get(activeCount)!=air) put(activeCount,air);
        if(get(landedCount)!=down) put(landedCount,down);
        if(get(clothCount)!=cloth) put(clothCount,cloth);
        if(get(blockedCount)!=blocked) put(blockedCount,blocked);
    }
}
}
extern "C" MSFS_CALLBACK void module_init() {
    if(client) return;
    number=fsVarsGetUnitId("number"); feet=fsVarsGetUnitId("feet");
    degrees=fsVarsGetUnitId("degrees"); speed=fsVarsGetUnitId("meters per second");
    running=fsVarsRegisterLVar("RR17_AD_RUNNING"); frame=fsVarsRegisterLVar("RR17_AD_FRAME");
    debit=fsVarsRegisterLVar("RR17_AD_DEBITED");
    managed=fsVarsRegisterLVar("RR17_WORLD_ACTIVE");
    activeCount=fsVarsRegisterLVar("RR17_WORLD_AIRBORNE");
    landedCount=fsVarsRegisterLVar("RR17_WORLD_LANDED");
    clothCount=fsVarsRegisterLVar("RR17_WORLD_GROUNDED_CLOTH");
    failures=fsVarsRegisterLVar("RR17_WORLD_ERRORS");
    lastException=fsVarsRegisterLVar("RR17_WORLD_EXCEPTION");
    lastSend=fsVarsRegisterLVar("RR17_WORLD_PACKET");
    lastIndex=fsVarsRegisterLVar("RR17_WORLD_PARAM");
    lastOp=fsVarsRegisterLVar("RR17_WORLD_OP");
    lastObject=fsVarsRegisterLVar("RR17_WORLD_ID");
    actualFt=fsVarsRegisterLVar("RR17_WORLD_ACTUAL_FT");
    expectedFt=fsVarsRegisterLVar("RR17_WORLD_TARGET_FT");
    sampledId=fsVarsRegisterLVar("RR17_WORLD_SAMPLE_ID");
    driftCount=fsVarsRegisterLVar("RR17_WORLD_DRIFTS");
    writeErrors=fsVarsRegisterLVar("RR17_WORLD_WRITE_ERRORS");
    visibilityErrors=fsVarsRegisterLVar("RR17_WORLD_VIS_ERRORS");
    blockedCount=fsVarsRegisterLVar("RR17_WORLD_BLOCKED");
    pinnedCount=fsVarsRegisterLVar("RR17_WORLD_ANCHORED");
    pinTotal=fsVarsRegisterLVar("RR17_WORLD_ANCHOR_USES");
    clothVerified=fsVarsRegisterLVar("RR17_WORLD_CLOTH_OPEN");
    clothStale=fsVarsRegisterLVar("RR17_WORLD_CLOTH_STALE");
    clothUnknown=fsVarsRegisterLVar("RR17_WORLD_CLOTH_UNKNOWN");
    rigFailures=fsVarsRegisterLVar("RR17_WORLD_RIG_FALLBACKS");
    foldingCount=fsVarsRegisterLVar("RR17_WORLD_FOLDING");
    foldTotal=fsVarsRegisterLVar("RR17_WORLD_FOLD_STARTS");
    foldEchoCount=fsVarsRegisterLVar("RR17_WORLD_FOLD_CONFIRMED");
    foldMissCount=fsVarsRegisterLVar("RR17_WORLD_FOLD_UNCONFIRMED");
    yCorrections=fsVarsRegisterLVar("RR17_WORLD_VY_RESETS");
    traceSamples=fsVarsRegisterLVar("RR17_WORLD_TRACE_SAMPLES");
    traceHolds=fsVarsRegisterLVar("RR17_WORLD_TRACE_HOLDS");
    traceRises=fsVarsRegisterLVar("RR17_WORLD_TRACE_RISES");
    traceTargetRises=fsVarsRegisterLVar("RR17_WORLD_TRACE_TARGET_RISES");
    stallCount=fsVarsRegisterLVar("RR17_WORLD_STALL_SWITCHES");
    packetCount=fsVarsRegisterLVar("RR17_WORLD_PACKET_MODELS");
    localCount=fsVarsRegisterLVar("RR17_WORLD_LOCAL_MOVERS");
    queuedCount=fsVarsRegisterLVar("RR17_WORLD_QUEUED_MOVERS");
    drifts=badWrites=badVisibility=0;
    for(auto key:{lastException,lastSend,lastIndex,lastOp,lastObject,driftCount,writeErrors,visibilityErrors}) put(key,0);
    for(int i=0;i<Count;++i) {
        char key[]="RR17_WORLD_00";
        key[11]+=(i+1)/10; key[12]+=(i+1)%10;
        owned[i]=fsVarsRegisterLVar(key);
    }
    latitude=fsVarsGetAVarId("PLANE LATITUDE"); longitude=fsVarsGetAVarId("PLANE LONGITUDE");
    altitude=fsVarsGetAVarId("PLANE ALTITUDE"); ground=fsVarsGetAVarId("GROUND ALTITUDE");
    heading=fsVarsGetAVarId("PLANE HEADING DEGREES TRUE"); pitch=fsVarsGetAVarId("PLANE PITCH DEGREES");
    vy=fsVarsGetAVarId("VELOCITY WORLD Y");
    vx=fsVarsGetAVarId("VELOCITY WORLD X"); vz=fsVarsGetAVarId("VELOCITY WORLD Z");
    wx=fsVarsGetAVarId("AMBIENT WIND X"); wz=fsVarsGetAVarId("AMBIENT WIND Z");
    pauseFlag=fsVarsRegisterLVar("RR17_WORLD_PAUSE_MASK");
    activeTicks=fsVarsRegisterLVar("RR17_WORLD_ACTIVE_TICKS");
    removedCount=fsVarsRegisterLVar("RR17_WORLD_CULLS");
    errors=0; pauseMask=0; put(pauseFlag,0); put(failures,0); reset();
    if(FAILED(SimConnect_Open(&client,"RR17 Cargo Visuals",0,0,0,0))) { client=0; error(); return; }
    bool ready=true;
    for(auto definition:{Position,ProbePosition}) {
        for(auto field:{"PLANE LATITUDE","PLANE LONGITUDE"})
            if(FAILED(SimConnect_AddToDataDefinition(client,definition,field,"degrees",SIMCONNECT_DATATYPE_FLOAT64))) ready=false;
    }
    if(!ready || FAILED(SimConnect_AddToDataDefinition(client,Position,"PLANE ALTITUDE","feet",SIMCONNECT_DATATYPE_FLOAT64)) ||
       FAILED(SimConnect_SubscribeToSystemEvent(client,Paused,"Pause_EX1")) ||
       FAILED(SimConnect_SubscribeToSystemEvent(client,Flight,"FlightLoaded")) ||
       FAILED(SimConnect_SubscribeToSystemEvent(client,Removed,"ObjectRemoved")) ||
       FAILED(SimConnect_CallDispatch(client,dispatch,nullptr))) {
        error(); SimConnect_Close(client); client=0;
    } else if(FAILED(SimConnect_SubscribeToSystemEvent(client,VisualFrame,"Frame"))) {
        // The regular physics callback remains usable on older hosts.
        error();
    }
}
// Publish the entire formation before physics, camera and LOD sampling.
// A late writer can miss the position snapshot for some or all pallets.
// This is the ONLY normal clock. The separate Frame event runs in Active
// Pause only. Keep the same integration and exact ramp clock on both paths.
extern "C" MSFS_CALLBACK void module_pre_sim_physics_update(float dt) {
    if(!client || pauseMask || !isfinite(dt) || dt<=0) return;
    dt=fmin(dt,1.0);
    elapsed+=dt;
    serviceRemovals();
    const bool run=get(running)>0.5;
    const double f=run ? get(frame) : 0;
    if(prior && (!run || f<lastFrame)) finish();
    if(run && (!prior || f<lastFrame) && f<48) begin();
    prior=run; lastFrame=f;
    if(current>=0) {
        auto& b=batches[current];
        if(get(debit)>0.5) b.committed=true;
        for(int i=0;i<Count;++i) {
            auto& p=b.items[i];
            const int exitFrame=8+3*(i/2);
            if(p.started || f>60) continue;
            const double late=clipTime(f)-clipTime(exitFrame);
            if(f<exitFrame) {
                // Give the sim up to 340 ms to assign the hidden object.
                // Pose, ownership and motion still start on the exit key.
                if(late>=-0.34 && !p.prop.pending && !p.waitingId && !p.prop.attempts) {
                    Item preview{};
                    if(detach(preview,i,late)) {
                        request(p.prop,Packed,preview.pos);
                        if(!p.prop.pending) { p.prop.retry=0; p.prop.attempts=0; }
                    }
                }
                continue;
            }
            if(detach(p,i,late)) {
                // This tick may only partially follow the crossing of the
                // keyframe. Do not integrate a full extra frame at low FPS.
                if(late>dt) fall(p,late-dt);
                else p.skipStep=dt-late;
            }
        }
    }
    advanceCargo(dt,run);
}
extern "C" MSFS_CALLBACK void module_deinit() {
    if(client) { reset(); SimConnect_Close(client); client=0; }
}
