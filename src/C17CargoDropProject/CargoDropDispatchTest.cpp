#include <windows.h>
#include <tchar.h>
#include <cassert>
#include <cstring>
#include <vector>
#include "SimConnect.h"

struct Request { DWORD request, definition, object; };
struct Spawn { DWORD request; SIMCONNECT_DATA_INITPOSITION position; };
struct Route { DWORD object; SIMCONNECT_DATA_WAYPOINT first; };
static std::vector<Request> requests;
static std::vector<Spawn> spawns;
static std::vector<Route> routes;

static HRESULT mockRequest(HANDLE, DWORD request, DWORD definition, DWORD object,
    SIMCONNECT_PERIOD, SIMCONNECT_DATA_REQUEST_FLAG = 0, DWORD = 0, DWORD = 0, DWORD = 0) {
    requests.push_back({request, definition, object});
    return S_OK;
}
static HRESULT mockSpawn(HANDLE, const char* title, SIMCONNECT_DATA_INITPOSITION position, DWORD request) {
    assert(std::strcmp("ISU_Animal", title) == 0);
    spawns.push_back({request, position});
    return S_OK;
}
static HRESULT mockRoute(HANDLE, DWORD, DWORD object, SIMCONNECT_DATA_SET_FLAG,
    DWORD count, DWORD size, void* rows) {
    assert(count == 3 && size == sizeof(SIMCONNECT_DATA_WAYPOINT));
    routes.push_back({object, *static_cast<SIMCONNECT_DATA_WAYPOINT*>(rows)});
    return S_OK;
}

#define SimConnect_RequestDataOnSimObject mockRequest
#define SimConnect_AICreateSimulatedObject mockSpawn
#define SimConnect_SetDataOnSimObject mockRoute
#undef _tmain
#define _tmain cargoHelperMain
#include "AIObjects.cpp"
#undef _tmain

template <typename Data> static void receive(DWORD request, DWORD definition, DWORD entries, const Data& value) {
    alignas(SIMCONNECT_RECV_SIMOBJECT_DATA) unsigned char buffer[sizeof(SIMCONNECT_RECV_SIMOBJECT_DATA) + sizeof(Data)] = {};
    auto* reply = reinterpret_cast<SIMCONNECT_RECV_SIMOBJECT_DATA*>(buffer);
    reply->dwID = SIMCONNECT_RECV_ID_SIMOBJECT_DATA;
    reply->dwRequestID = request;
    reply->dwDefineID = definition;
    reply->dwDefineCount = entries;
    std::memcpy(&reply->dwData, &value, sizeof value);
    MyDispatchProcSO(reply, sizeof buffer, nullptr);
}
static void light(double value) { receive(REQUEST_LVAR_DROP, DEFINITION_LVAR_DROP, 1, value); }
static void position(double latitude) {
    receive(REQUEST_USER_POSITION, DEFINITION_USER_POSITION, 4, UserPosition{latitude, -80, 2500, 90});
}
static void assigned(DWORD request, DWORD object) {
    SIMCONNECT_RECV_ASSIGNED_OBJECT_ID reply{};
    reply.dwID = SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID;
    reply.dwRequestID = request;
    reply.dwObjectID = object;
    MyDispatchProcSO(&reply, sizeof reply, nullptr);
}

int main() {
    light(1); assert(requests.empty());              // connecting while already green
    light(0); assert(requests.empty());              // falling edge
    receive(REQUEST_LVAR_DROP, DEFINITION_USER_POSITION, 1, 1.0);
    assert(requests.empty());                       // wrong schema
    light(-1); light(1); assert(requests.size() == 1); // nonzero booleans are equivalent
    assert(requests[0].definition == DEFINITION_USER_POSITION && requests[0].object == SIMCONNECT_OBJECT_ID_USER);
    position(25.0); position(26.0);                // synthetic completions, returned in either order
    assert(spawns.size() == 2 && spawns[0].request != spawns[1].request && routes.empty());
    assigned(spawns[1].request, 90); assigned(spawns[0].request, 80);
    assert(routes.size() == 2);
    assert(routes[0].object == 90 && routes[0].first.Latitude == 26.0);
    assert(routes[1].object == 80 && routes[1].first.Latitude == 25.0);
    assigned(spawns[0].request, 80); assigned(999, 91);
    assert(routes.size() == 2);                     // duplicate/unknown assignment ignored
    SIMCONNECT_RECV_EVENT x{};
    x.dwID = SIMCONNECT_RECV_ID_EVENT; x.uEventID = EVENT_X;
    MyDispatchProcSO(&x, sizeof x, nullptr);
    assert(spawns.size() == 2 && requests.size() == 1 && routes.size() == 4); // X does not spawn
#ifdef CHECK_CARGO_POLL
    requestDropSignal();
    assert(requests.back().request == REQUEST_LVAR_DROP &&
           requests.back().definition == DEFINITION_LVAR_DROP &&
           requests.back().object == SIMCONNECT_OBJECT_ID_USER);
#endif
    puts("PASS: cargo signal, schema, asynchronous object routing, and X behavior");
}
