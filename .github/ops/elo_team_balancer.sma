#include <amxmodx>
#include <reapi>
#include <csstatsx_sql>

#define PLUGIN "ELO Team Balancer"
#define VERSION "1.0"
#define AUTHOR "server"

new g_pEnable;
new g_pFixCounts;
new g_pMinPlayers;
new g_pMinDiff;
new g_pMinGain;
new g_pCooldown;
new g_pDefaultSkill;

new TeamName:g_iPendingTeam[MAX_PLAYERS + 1];
new g_iRoundsSinceSwap = 999;

public plugin_init()
{
    register_plugin(PLUGIN, VERSION, AUTHOR);
    register_dictionary("elotb.txt");

    g_pEnable = register_cvar("elotb_enable", "1");
    g_pFixCounts = register_cvar("elotb_fix_counts", "1");
    g_pMinPlayers = register_cvar("elotb_min_players", "4");
    g_pMinDiff = register_cvar("elotb_min_diff", "40.0");
    g_pMinGain = register_cvar("elotb_min_gain", "20.0");
    g_pCooldown = register_cvar("elotb_cooldown", "2");
    g_pDefaultSkill = register_cvar("elotb_default_skill", "100.0");

    register_event("HLTV", "EventRoundNew", "a", "1=0", "2=0");
    RegisterHookChain(RG_CBasePlayer_Spawn, "RG_PlayerSpawn_Pre", false);
}

public client_putinserver(id)
{
    g_iPendingTeam[id] = TEAM_UNASSIGNED;
}

public client_disconnected(id)
{
    g_iPendingTeam[id] = TEAM_UNASSIGNED;
}

public EventRoundNew()
{
    g_iRoundsSinceSwap++;

    for (new id = 1; id <= MaxClients; id++)
    {
        if (g_iPendingTeam[id] != TEAM_UNASSIGNED && !is_user_connected(id))
            g_iPendingTeam[id] = TEAM_UNASSIGNED;
    }

    if (!get_pcvar_num(g_pEnable))
        return;

    new cooldown = get_pcvar_num(g_pCooldown);
    if (cooldown > 0 && g_iRoundsSinceSwap < cooldown)
        return;

    BalanceTeams();
}

public RG_PlayerSpawn_Pre(id)
{
    if (g_iPendingTeam[id] == TEAM_UNASSIGNED)
        return HC_CONTINUE;

    new TeamName:target = g_iPendingTeam[id];
    g_iPendingTeam[id] = TEAM_UNASSIGNED;

    if (!is_user_connected(id) || is_user_bot(id) || is_user_hltv(id))
        return HC_CONTINUE;

    new TeamName:cur = TeamName:get_member(id, m_iTeam);
    if (cur == target)
        return HC_CONTINUE;

    if ((cur == TEAM_TERRORIST && target == TEAM_CT) || (cur == TEAM_CT && target == TEAM_TERRORIST))
    {
        rg_switch_team(id);
        client_print(id, print_center, "%L", id, "ELOTB_YOU_MOVED");
    }

    return HC_CONTINUE;
}

BalanceTeams()
{
    new TeamName:teams[MAX_PLAYERS + 1];
    new Float:skills[MAX_PLAYERS + 1];
    new Float:sumT = 0.0;
    new Float:sumCT = 0.0;
    new nT = 0;
    new nCT = 0;

    new Float:fDefault = get_pcvar_float(g_pDefaultSkill);
    if (fDefault <= 0.0)
        fDefault = 100.0;

    for (new id = 1; id <= MaxClients; id++)
    {
        if (!is_user_connected(id) || is_user_bot(id) || is_user_hltv(id))
            continue;

        new TeamName:team = TeamName:get_member(id, m_iTeam);
        if (team != TEAM_TERRORIST && team != TEAM_CT)
            continue;

        new Float:skill = fDefault;
        if (!get_user_skill(id, skill) || skill <= 0.0)
            skill = fDefault;

        teams[id] = team;
        skills[id] = skill;

        if (team == TEAM_TERRORIST)
        {
            nT++;
            sumT += skill;
        }
        else
        {
            nCT++;
            sumCT += skill;
        }
    }

    new total = nT + nCT;
    if (total < get_pcvar_num(g_pMinPlayers) || nT == 0 || nCT == 0)
        return;

    // 1) Fix human team sizes if they are off by 2 or more.
    if (nT != nCT && get_pcvar_num(g_pFixCounts))
    {
        new diffCount = nT - nCT;
        if (diffCount >= 2 || diffCount <= -2)
        {
            new TeamName:donorTeam = (nT > nCT) ? TEAM_TERRORIST : TEAM_CT;
            new TeamName:targetTeam = (donorTeam == TEAM_TERRORIST) ? TEAM_CT : TEAM_TERRORIST;
            new Float:sumDonor = (donorTeam == TEAM_TERRORIST) ? sumT : sumCT;
            new Float:sumTarget = (donorTeam == TEAM_TERRORIST) ? sumCT : sumT;

            new candidate = 0;
            new Float:bestNewDiff = 999999.0;

            for (new id = 1; id <= MaxClients; id++)
            {
                if (teams[id] != donorTeam)
                    continue;

                new Float:newDiff = floatabs((sumDonor - skills[id]) - (sumTarget + skills[id]));
                if (newDiff < bestNewDiff)
                {
                    bestNewDiff = newDiff;
                    candidate = id;
                }
            }

            if (candidate)
            {
                g_iPendingTeam[candidate] = targetTeam;
                g_iRoundsSinceSwap = 0;

                new name[32];
                get_user_name(candidate, name, charsmax(name));

                if (targetTeam == TEAM_CT)
                {
                    for (new id = 1; id <= MaxClients; id++)
                    {
                        if (is_user_connected(id) && !is_user_bot(id))
                            client_print_color(id, print_team_default, "%L", id, "ELOTB_MOVED", name, "CT");
                    }
                }
                else
                {
                    for (new id = 1; id <= MaxClients; id++)
                    {
                        if (is_user_connected(id) && !is_user_bot(id))
                            client_print_color(id, print_team_default, "%L", id, "ELOTB_MOVED", name, "T");
                    }
                }

                log_amx("[ELOTB] move %s to %s (counts T=%d CT=%d, ELO T=%.1f CT=%.1f)",
                    name, (targetTeam == TEAM_CT) ? "CT" : "T", nT, nCT, sumT, sumCT);
            }
        }
        return;
    }

    // 2) Equal team sizes: swap two humans if their ELO difference is too high.
    if (nT != nCT)
        return;

    new Float:diff = floatabs(sumT - sumCT);
    new Float:minDiff = get_pcvar_float(g_pMinDiff);
    if (diff < minDiff)
        return;

    new bool:bCTStronger = (sumCT > sumT);
    new TeamName:strongTeam = bCTStronger ? TEAM_CT : TEAM_TERRORIST;
    new TeamName:weakTeam = bCTStronger ? TEAM_TERRORIST : TEAM_CT;
    new Float:sumStrong = bCTStronger ? sumCT : sumT;
    new Float:sumWeak = bCTStronger ? sumT : sumCT;

    new bestStrong = 0;
    new bestWeak = 0;
    new Float:bestNewDiff = 999999.0;

    for (new p = 1; p <= MaxClients; p++)
    {
        if (teams[p] != strongTeam)
            continue;

        for (new q = 1; q <= MaxClients; q++)
        {
            if (teams[q] != weakTeam)
                continue;

            new Float:newDiff = floatabs((sumStrong - skills[p] + skills[q]) - (sumWeak - skills[q] + skills[p]));
            if (newDiff < bestNewDiff)
            {
                bestNewDiff = newDiff;
                bestStrong = p;
                bestWeak = q;
            }
        }
    }

    if (!bestStrong || !bestWeak)
        return;

    new Float:gain = diff - bestNewDiff;
    new Float:minGain = get_pcvar_float(g_pMinGain);

    if (gain < minGain || bestNewDiff >= diff)
        return;

    g_iPendingTeam[bestStrong] = weakTeam;
    g_iPendingTeam[bestWeak] = strongTeam;
    g_iRoundsSinceSwap = 0;

    new nameStrong[32], nameWeak[32];
    get_user_name(bestStrong, nameStrong, charsmax(nameStrong));
    get_user_name(bestWeak, nameWeak, charsmax(nameWeak));

    for (new id = 1; id <= MaxClients; id++)
    {
        if (is_user_connected(id) && !is_user_bot(id))
            client_print_color(id, print_team_default, "%L", id, "ELOTB_SWAPPED", nameStrong, nameWeak);
    }

    log_amx("[ELOTB] swap %s <-> %s (ELO T=%.1f CT=%.1f diff %.1f -> %.1f, gain %.1f)",
        nameStrong, nameWeak, sumT, sumCT, diff, bestNewDiff, gain);
}
