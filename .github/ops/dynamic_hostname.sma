#include <amxmodx>

#define PLUGIN "Dynamic Hostname"
#define VERSION "1.0"
#define AUTHOR "server"

#define TASK_UPDATE_PERIODIC 41100
#define TASK_UPDATE_ONCE 41101

new g_pEnable;
new g_pBase;

public plugin_init()
{
    register_plugin(PLUGIN, VERSION, AUTHOR);

    g_pEnable = register_cvar("dynhost_enable", "1");
    g_pBase = register_cvar("dynhost_base", "CS 1.6 Public | Classic");

    // Periodic refresh (also catches server_restart/map changes)
    set_task(15.0, "UpdateHostname", TASK_UPDATE_PERIODIC, _, _, "b");
}

public plugin_cfg()
{
    UpdateHostname();
}

public client_putinserver(id)
{
    if (is_user_bot(id) || is_user_hltv(id))
        return;

    set_task(1.0, "UpdateHostname", TASK_UPDATE_ONCE);
}

public client_disconnected(id)
{
    if (is_user_bot(id) || is_user_hltv(id))
        return;

    set_task(0.3, "UpdateHostname", TASK_UPDATE_ONCE);
}

public UpdateHostname()
{
    if (!get_pcvar_num(g_pEnable))
        return;

    new players[32], num;
    get_players(players, num);

    new humans = 0;
    for (new i = 0; i < num; i++)
    {
        new p = players[i];
        if (is_user_bot(p) || is_user_hltv(p))
            continue;
        humans++;
    }

    new map[32];
    get_mapname(map, charsmax(map));

    new base[64], name[128];
    get_pcvar_string(g_pBase, base, charsmax(base));
    if (!base[0])
        copy(base, charsmax(base), "CS 1.6 Public | Classic");

    formatex(name, charsmax(name), "%s [%d/%d] %s", base, humans, get_maxplayers(), map);

    // CS 1.6 browser-friendly length
    if (strlen(name) > 63)
        name[63] = EOS;

    set_cvar_string("hostname", name);
}
