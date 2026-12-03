fx_version 'cerulean'
game 'gta5'

name 'misk-cellphone'
description 'Custom Qbox Smartphone OS'
version '1.0.0'

shared_scripts { 
    '@ox_lib/init.lua', 
    '@oxmysql/lib/MySQL.lua', -- ALLOWS DATABASE ACCESS
    'config.lua' 
}

client_scripts { 'client.lua' }
server_scripts { 'server.lua' }

ui_page 'ui/index.html'

files {
    'ui/index.html',
    'ui/style.css',
    'ui/script.js',
    'data/contacts.json'
}

dependencies { 
    'ox_lib', 
    'qbx_core',
    'oxmysql',
    'ox_inventory' -- REQUIRED FOR THE CELLPHONE ITEM CHECK
}
