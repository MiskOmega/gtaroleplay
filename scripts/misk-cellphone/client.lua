local phoneOpen = false

-- Core function to open the phone (so we can call it from the command AND the item)
local function OpenPhoneUI()
    if phoneOpen then return end
    
    -- STRICT CHECK: Does the player have the 'cellphone' item in their ox_inventory?
    local phoneCount = exports.ox_inventory:Search('count', 'cellphone')
    if phoneCount < 1 then
        lib.notify({type='error', description='You do not have a cellphone on you.'})
        return
    end
    
    -- Ask server for our character's phone data
    local phoneData = lib.callback.await('misk-cellphone:server:getPhoneData', false)
    
    if phoneData then
        phoneOpen = true
        SetNuiFocus(true, true)
        
        -- Play the Scully 'phone' emote
        ExecuteCommand('e phone')
        
        SendNUIMessage({
            action = "openPhone",
            data = phoneData
        })
    else
        lib.notify({type='error', description='No cellular connection.'})
    end
end

-- The Command
RegisterCommand(Config.Command, function()
    OpenPhoneUI()
end)

-- NEW: Binds the command to the 'P' key by default
RegisterKeyMapping(Config.Command, 'Open Cellphone OS', 'keyboard', 'p')

-- NEW: Event triggered when using the item from the inventory
RegisterNetEvent('misk-cellphone:client:useItem', function()
    OpenPhoneUI()
end)

-- Called by JS when pressing Escape or clicking the Home Bar
RegisterNUICallback('closePhone', function(data, cb)
    phoneOpen = false
    SetNuiFocus(false, false)
    
    -- Cancel the Scully emote when putting the phone away
    ExecuteCommand('e c')
    
    cb('ok')
end)

-- Keep your existing Garage code below this line!
RegisterNUICallback('getVehicles', function(data, cb)
    local vehicles = lib.callback.await('misk-cellphone:server:getVehicles', false)
    cb(vehicles)
end)

RegisterNUICallback('summonVehicle', function(data, cb)
    cb('ok')
    local plate = data.plate
    local ped = PlayerPedId()
    
    -- Client only calculates WHERE they want the car, then asks the server to do it safely
    local forwardCoords = GetOffsetFromEntityInWorldCoords(ped, 0.0, 6.0, 0.0)
    local heading = GetEntityHeading(ped)

    TriggerServerEvent('misk-cellphone:server:summonVehicle', plate, forwardCoords, heading)
end)

-- The Server calls this back ONLY if the player passes the security checks
RegisterNetEvent('misk-cellphone:client:finishSummon', function(netId, plate, modsJson)
    -- Wait for the network to sync the server's new vehicle to the client
    local timer = 0
    while not NetworkDoesNetworkIdExist(netId) and timer < 50 do
        Wait(100)
        timer = timer + 1
    end

    local veh = NetworkGetEntityFromNetworkId(netId)
    if not DoesEntityExist(veh) then return end

    SetNetworkIdCanMigrate(netId, true)
    
    -- Apply the visual mods and plate
    local props = json.decode(modsJson)
    lib.setVehicleProperties(veh, props)
    SetVehicleNumberPlateText(veh, plate)
    
    -- Spawn the little mechanic ped
    local mechModel = `s_m_y_xmech_01`
    lib.requestModel(mechModel)
    local mechPed = CreatePedInsideVehicle(veh, -1, mechModel, -1, true, false)
    
    TaskLeaveVehicle(mechPed, veh, 0)
    TaskWanderStandard(mechPed, 10.0, 10)
    
    lib.notify({title='Mechanic', description='Brought your ride around. See ya!', type='success'})
    TriggerEvent("vehiclekeys:client:SetOwner", plate)

    SetTimeout(5000, function()
        if DoesEntityExist(mechPed) then
            DeleteEntity(mechPed)
        end
    end)
end)

-- ==========================================
-- BANKING APP CALLBACKS (Bridges to misk-banking)
-- ==========================================
RegisterNUICallback('getBankData', function(data, cb)
    -- Asks the misk-banking script for our data
    local accountData = lib.callback.await('misk-banking:server:getAccountInfo', false)
    cb(accountData or {})
end)

RegisterNUICallback('createAccount', function(data, cb)
    cb('ok')
    TriggerServerEvent('misk-banking:server:createAccount')
end)

RegisterNUICallback('deleteAccount', function(data, cb)
    cb('ok')
    TriggerServerEvent('misk-banking:server:deleteAccount')
end)

RegisterNUICallback('deposit', function(data, cb)
    cb('ok')
    TriggerServerEvent('misk-banking:server:deposit', data.amount)
end)

RegisterNUICallback('withdraw', function(data, cb)
    cb('ok')
    TriggerServerEvent('misk-banking:server:withdraw', data.amount)
end)

RegisterNUICallback('wireMoney', function(data, cb)
    cb('ok')
    TriggerServerEvent('misk-banking:server:wireTransfer', data.routing, data.amount)
end)
