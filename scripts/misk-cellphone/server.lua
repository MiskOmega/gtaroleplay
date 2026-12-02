local ContactsDB = {}

CreateThread(function()
    local loadFile = LoadResourceFile(GetCurrentResourceName(), "data/contacts.json")
    if loadFile then ContactsDB = json.decode(loadFile) or {} end
end)

lib.callback.register('misk-cellphone:server:getPhoneData', function(source)
    local player = exports.qbx_core:GetPlayer(source)
    if not player then return nil end

    local charInfo = player.PlayerData.charinfo
    local phoneNum = charInfo.phone or "NO-SIM"
    local bankMoney = player.PlayerData.money['bank'] or 0
    local cashMoney = player.PlayerData.money['cash'] or 0

    return {
        citizenid = player.PlayerData.citizenid,
        license = player.PlayerData.license,
        phone = phoneNum,
        name = charInfo.firstname .. " " .. charInfo.lastname,
        job = player.PlayerData.job.label .. " (" .. player.PlayerData.job.grade.name .. ")",
        gang = player.PlayerData.gang.label,
        bank = bankMoney,
        cash = cashMoney
    }
end)

-- ==========================================
-- THIS WAS MISSING: Fetch the player's garage list
-- ==========================================
lib.callback.register('misk-cellphone:server:getVehicles', function(source)
    local player = exports.qbx_core:GetPlayer(source)
    if not player then return {} end
    
    local result = MySQL.query.await('SELECT vehicle, plate, state, garage, mods FROM player_vehicles WHERE citizenid = ?', {player.PlayerData.citizenid})
    return result or {}
end)

-- ==========================================
-- SECURE ZERO-TRUST VEHICLE SUMMONING
-- ==========================================
RegisterNetEvent('misk-cellphone:server:summonVehicle', function(plate, forwardCoords, heading)
    local src = source
    local player = exports.qbx_core:GetPlayer(src)
    if not player then return end

    -- 1. SECURITY: Check if the player ACTUALLY owns this specific plate
    local result = MySQL.query.await('SELECT vehicle, state, mods FROM player_vehicles WHERE plate = ? AND citizenid = ?', {plate, player.PlayerData.citizenid})
    
    if not result or not result[1] then
        return TriggerClientEvent('ox_lib:notify', src, {type='error', description='You do not own this vehicle!'})
    end

    local vehData = result[1]

    -- 2. SECURITY: Check if it's already out
    if vehData.state == 0 then
        return TriggerClientEvent('ox_lib:notify', src, {type='error', description='Vehicle is already out of the garage!'})
    end

    -- 3. SECURITY: Update the database FIRST to prevent spam-clicking the button
    MySQL.update.await('UPDATE player_vehicles SET state = 0 WHERE plate = ?', {plate})

    -- 4. SERVER-SIDE SPAWN: Server creates the entity so it bypasses Entity Lockdown
    local modelHash = GetHashKey(vehData.vehicle)
    local veh = CreateVehicle(modelHash, forwardCoords.x, forwardCoords.y, forwardCoords.z, heading, true, true)
    
    -- Wait for the server to finish generating the physical entity
    while not DoesEntityExist(veh) do Wait(0) end

    local netId = NetworkGetNetworkIdFromEntity(veh)
    
    -- 5. Give the keys safely on the server
    pcall(function() exports.qbx_vehiclekeys:GiveKeys(src, veh) end)

    -- 6. Pass the verified vehicle back to the client to apply cosmetics & spawn the mechanic
    TriggerClientEvent('misk-cellphone:client:finishSummon', src, netId, plate, vehData.mods)
end)

-- Make the cellphone usable in the inventory
exports.qbx_core:CreateUseableItem('cellphone', function(source, item)
    TriggerClientEvent('misk-cellphone:client:useItem', source)
end)
