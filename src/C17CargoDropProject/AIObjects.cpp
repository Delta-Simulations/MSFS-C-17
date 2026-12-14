#include <windows.h>
#include <tchar.h>
#include <stdio.h>
#include <map>
#include <cmath>
#include <cstring>
#include "SimConnect.h"

int quit = 0;
HANDLE hSimConnect = NULL;

// Sync external cargo to the same release indication as the onboard animation.
bool g_lastDrop = false;
bool   g_lastDropValid = false;
DWORD  g_lastDropPollTick = 0;

// Define event IDs
enum EVENT_ID {
    EVENT_Z = 1,   // Spawn cargo by key
    EVENT_X = 2,   // Set waypoints
    EVENT_C = 3    // Remove all cargo
};

enum DATA_REQUEST_ID {
    REQUEST_USER_POSITION = 0,
    REQUEST_LVAR_DROP = 2
};

enum DEFINITION_ID {
    DEFINITION_USER_POSITION = 0,
    DEFINITION_WAYPOINT,
    DEFINITION_LVAR_DROP
};

// Structure to hold user position data
struct UserPosition {
    double Latitude;
    double Longitude;
    double Altitude;
    double Heading;
};
struct PendingCargo {
    UserPosition origin;
    DWORD queuedAt;
};
std::map<DWORD, PendingCargo> pendingCargo;
std::map<DWORD, UserPosition> cargoOrigins;
DWORD nextCargoRequest = 100;

HRESULT requestUserPosition() {
    return SimConnect_RequestDataOnSimObject(
        hSimConnect, REQUEST_USER_POSITION, DEFINITION_USER_POSITION,
        SIMCONNECT_OBJECT_ID_USER, SIMCONNECT_PERIOD_ONCE);
}

HRESULT requestDropSignal() {
    return SimConnect_RequestDataOnSimObject(
        hSimConnect, REQUEST_LVAR_DROP, DEFINITION_LVAR_DROP,
        SIMCONNECT_OBJECT_ID_USER, SIMCONNECT_PERIOD_ONCE);
}

// Spawn cargo at user-defined location
void setUpCargo(double latitude, double longitude, double altitude, double heading)
{
    SIMCONNECT_DATA_INITPOSITION Init;
    HRESULT hr;

    Init.Altitude = altitude;      // Altitude above sea level
    Init.Latitude = latitude;      // Latitude
    Init.Longitude = longitude;     // Longitude
    Init.Pitch = 0.0;
    Init.Bank = 0.0;
    Init.Heading = heading;       // Heading
    Init.OnGround = 0;             // Not on ground
    Init.Airspeed = 0;

    printf("Spawning Cargo at Lat: %f, Lon: %f, Alt: %f, Heading: %f\n",
        latitude, longitude, altitude, heading);

    const DWORD request = nextCargoRequest++;
    hr = SimConnect_AICreateSimulatedObject(
        hSimConnect,
        "ISU_Animal",                    // Model title in sim
        Init,
        request
    );

    if (FAILED(hr)) {
        printf("Failed to spawn Cargo. HRESULT: %ld\n", hr);
    } else {
        pendingCargo.emplace(request, PendingCargo{{latitude, longitude, altitude, heading}, GetTickCount()});
    }
}

// Set waypoints for the cargo
void setCargoWaypoints(double latitude, double longitude, double altitude, DWORD cargoID)
{
    HRESULT hr;

    SIMCONNECT_DATA_WAYPOINT waypoints[3] = {};

    // First waypoint: slightly below, slow descent
    waypoints[0].Latitude = latitude;
    waypoints[0].Longitude = longitude;
    waypoints[0].Altitude = altitude - 30.0;
    waypoints[0].ktsSpeed = 3.0;
    waypoints[0].Flags = SIMCONNECT_WAYPOINT_SPEED_REQUESTED;

    // Second waypoint: lower
    waypoints[1].Latitude = latitude;
    waypoints[1].Longitude = longitude;
    waypoints[1].Altitude = altitude - 100.0;
    waypoints[1].ktsSpeed = 0.5;
    waypoints[1].Flags = SIMCONNECT_WAYPOINT_SPEED_REQUESTED;

    // Third waypoint: down to ground
    waypoints[2].Latitude = latitude;
    waypoints[2].Longitude = longitude;
    waypoints[2].Altitude = 0.0;
    waypoints[2].ktsSpeed = 15.0;
    waypoints[2].Flags = SIMCONNECT_WAYPOINT_WRAP_TO_FIRST |
        SIMCONNECT_WAYPOINT_SPEED_REQUESTED;

    hr = SimConnect_SetDataOnSimObject(
        hSimConnect,
        DEFINITION_WAYPOINT,
        cargoID,
        0,
        ARRAYSIZE(waypoints),
        sizeof(SIMCONNECT_DATA_WAYPOINT),
        waypoints
    );

    if (FAILED(hr)) {
        printf("Failed to set waypoints for Cargo. HRESULT: %ld\n", hr);
    }
    else {
        printf("Waypoints set successfully for Cargo ID %lu.\n", cargoID);
    }
}

// Remove all spawned cargo
void removeAllCargo()
{
    HRESULT hr;

    for (const auto& cargo : cargoOrigins) {
        const auto cargoID = cargo.first;
        if (cargoID != SIMCONNECT_OBJECT_ID_USER) {
            hr = SimConnect_AIRemoveObject(hSimConnect, cargoID, 0);
            if (SUCCEEDED(hr)) {
                printf("Cargo removed successfully. ID: %lu\n", cargoID);
            }
            else {
                printf("Failed to remove Cargo. HRESULT: %d\n", hr);
            }
        }
    }
    cargoOrigins.clear();
}

// Handle SimConnect events
void CALLBACK MyDispatchProcSO(SIMCONNECT_RECV* pData, DWORD cbData, void* pContext)
{
    HRESULT hr;

    switch (pData->dwID)
    {
    case SIMCONNECT_RECV_ID_EVENT:
    {
        SIMCONNECT_RECV_EVENT* evt = (SIMCONNECT_RECV_EVENT*)pData;

        switch (evt->uEventID)
        {
        case EVENT_Z:
            // Request the user's current position to spawn cargo
            hr = requestUserPosition();
            if (FAILED(hr)) {
                printf("Failed to request user position (Z). HRESULT: %d\n", hr);
            }
            break;

        case EVENT_X:
            // Reissue the existing cargo routes without spawning or moving the target.
            for (const auto& cargo : cargoOrigins) {
                const auto& origin = cargo.second;
                setCargoWaypoints(origin.Latitude, origin.Longitude, origin.Altitude, cargo.first);
            }
            break;
        case EVENT_C:
            removeAllCargo();
            break;

        default:
            printf("Unhandled Event ID: %lu\n", evt->uEventID);
            break;
        }
        break;
    }

    case SIMCONNECT_RECV_ID_SIMOBJECT_DATA:
    {
        SIMCONNECT_RECV_SIMOBJECT_DATA* pObjData =
            (SIMCONNECT_RECV_SIMOBJECT_DATA*)pData;

        if (pObjData->dwRequestID == REQUEST_USER_POSITION &&
            pObjData->dwDefineID == DEFINITION_USER_POSITION && pObjData->dwDefineCount == 4)
        {
            UserPosition position{};
            const auto offset = reinterpret_cast<const char*>(&pObjData->dwData) - reinterpret_cast<const char*>(pData);
            if (cbData < offset + sizeof position) break;
            std::memcpy(&position, &pObjData->dwData, sizeof position);
            double latitude = position.Latitude;
            double longitude = position.Longitude;
            double altitude = position.Altitude;
            double heading = position.Heading;

            printf("User Position - Lat: %f, Lon: %f, Alt: %f, Heading: %f\n",
                latitude, longitude, altitude, heading);

            // Spawn cargo at this position
            setUpCargo(latitude, longitude, altitude, heading);

        }
        else if (pObjData->dwRequestID == REQUEST_LVAR_DROP &&
                 pObjData->dwDefineID == DEFINITION_LVAR_DROP && pObjData->dwDefineCount == 1)
        {
            double value{};
            const auto offset = reinterpret_cast<const char*>(&pObjData->dwData) - reinterpret_cast<const char*>(pData);
            if (cbData < offset + sizeof value) break;
            std::memcpy(&value, &pObjData->dwData, sizeof value);
            if (!std::isfinite(value)) break;
            const bool currentDrop = value != 0.0;
            const bool released = g_lastDropValid && !g_lastDrop && currentDrop;
            g_lastDrop = currentDrop;
            g_lastDropValid = true;

            if (released) {
                hr = requestUserPosition();
                if (FAILED(hr)) printf("Could not read position for cargo drop. HRESULT: %ld\n", hr);
            }
        }
        break;
    }

    case SIMCONNECT_RECV_ID_ASSIGNED_OBJECT_ID:
    {
        SIMCONNECT_RECV_ASSIGNED_OBJECT_ID* pObjData =
            (SIMCONNECT_RECV_ASSIGNED_OBJECT_ID*)pData;

        const auto pending = pendingCargo.find(pObjData->dwRequestID);
        if (pending != pendingCargo.end() && pObjData->dwObjectID != SIMCONNECT_OBJECT_ID_USER) {
            const auto origin = pending->second.origin;
            pendingCargo.erase(pending);
            const DWORD cargoID = pObjData->dwObjectID;
            cargoOrigins.emplace(cargoID, origin);
            printf("Cargo assigned object ID: %lu\n", cargoID);
            setCargoWaypoints(origin.Latitude, origin.Longitude, origin.Altitude, cargoID);
        }
        break;
    }

    case SIMCONNECT_RECV_ID_EXCEPTION:
    {
        const auto* error = (const SIMCONNECT_RECV_EXCEPTION*)pData;
        printf("SimConnect exception: %lu (send %lu, index %lu)\n",
            error->dwException, error->dwSendID, error->dwIndex);
        break;
    }

    case SIMCONNECT_RECV_ID_QUIT:
        quit = 1;
        break;

    default:
        printf("Unhandled Data ID: %lu\n", pData->dwID);
        break;
    }
}

void testCargoSpawn()
{
    HRESULT hr;

    if (SUCCEEDED(SimConnect_Open(&hSimConnect, "Cargo Debug Spawn", NULL, 0, 0, 0)))
    {
        printf("Connected to Flight Simulator!\n");

        // Map events
        hr = SimConnect_MapClientEventToSimEvent(hSimConnect, EVENT_Z);
        hr = SimConnect_MapClientEventToSimEvent(hSimConnect, EVENT_X);
        hr = SimConnect_MapClientEventToSimEvent(hSimConnect, EVENT_C);

        // Add client events to group 0
        hr = SimConnect_AddClientEventToNotificationGroup(hSimConnect, 0, EVENT_Z);
        hr = SimConnect_AddClientEventToNotificationGroup(hSimConnect, 0, EVENT_X);
        hr = SimConnect_AddClientEventToNotificationGroup(hSimConnect, 0, EVENT_C);

        // Enable input for Z, X, and C keys
        hr = SimConnect_MapInputEventToClientEvent(hSimConnect, 0, "Z", EVENT_Z);
        hr = SimConnect_MapInputEventToClientEvent(hSimConnect, 0, "X", EVENT_X);
        hr = SimConnect_MapInputEventToClientEvent(hSimConnect, 0, "C", EVENT_C);
        hr = SimConnect_SetInputGroupState(hSimConnect, 0, SIMCONNECT_STATE_ON);

        // Set up a definition for the user's position
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_USER_POSITION,
            "Plane Latitude",
            "degrees"
        );
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_USER_POSITION,
            "Plane Longitude",
            "degrees"
        );
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_USER_POSITION,
            "Plane Altitude",
            "feet"
        );
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_USER_POSITION,
            "Plane Heading Degrees True",
            "degrees"
        );

        // Set up a definition for waypoints
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_WAYPOINT,
            "AI Waypoint List",
            "number",
            SIMCONNECT_DATATYPE_WAYPOINT
        );

        // Set up L:C17_AD_GreenLT L:Var definition (MSFS/SimConnect L:Var pattern)
        hr = SimConnect_AddToDataDefinition(
            hSimConnect,
            DEFINITION_LVAR_DROP,
            "L:C17_AD_GreenLT",
            "number",
            SIMCONNECT_DATATYPE_FLOAT64
        ); // L vars are always FLOAT64 and use "number" as unit.[web:12][web:8]

        printf("Press 'Z' to spawn Cargo.\n");
        printf("Press 'X' to set waypoints for Cargo.\n");
        printf("Press 'C' to remove all Cargo.\n");
        printf("A rising L:C17_AD_GreenLT signal drops cargo.\n");

        g_lastDropValid = false;
        g_lastDropPollTick = GetTickCount();

        while (0 == quit)
        {
            SimConnect_CallDispatch(hSimConnect, MyDispatchProcSO, NULL);

            // Poll L:C17_AD_GreenLT every 200 ms
            DWORD now = GetTickCount();
            if (now - g_lastDropPollTick >= 200) {
                g_lastDropPollTick = now;

                hr = requestDropSignal();
                if (FAILED(hr)) printf("Could not read cargo release signal. HRESULT: %ld\n", hr);
                for (auto it = pendingCargo.begin(); it != pendingCargo.end();) {
                    if (now - it->second.queuedAt >= 10000) {
                        printf("Cargo spawn request %lu was not acknowledged.\n", it->first);
                        it = pendingCargo.erase(it);
                    } else {
                        ++it;
                    }
                }
            }

            Sleep(1);
        }

        hr = SimConnect_Close(hSimConnect);
    }
    else
    {
        printf("Failed to connect to Flight Simulator.\n");
    }
}

int __cdecl _tmain(int argc, _TCHAR* argv[])
{
    testCargoSpawn();
    return 0;
}
