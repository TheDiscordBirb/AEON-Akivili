import { 
    Client,
    ClientUser,
    Collection,
    Guild,
    GuildMember,
    NonThreadGuildBasedChannel,
    Snowflake
} from "discord.js";
import { Event } from "../structures/event";
import { notificationManager } from "../functions/notification";
import { NotificationType } from "../types/event";
import { config } from "../const";
import { clients } from "../structures/client";
import { Logger } from "../logger";
import { ErrorNames } from "../types/error-handler";

const logger = new Logger("ServerJoin");

// TODO: rework, test
export default new Event("guildCreate", async (guild) => {
    const client = clients.find((c) => c.guilds.cache.has(guild.id));
    if(!client) throw new Error(ErrorNames.NO_CLIENT_IN_CACHE);
});

export const serverJoinMakeNotification = async (client: Client, guild: Guild): Promise<{
    executingUser: ClientUser,
    notificationType: NotificationType,
    guild: Guild,
    guildData: {guildChannels: Collection<string, NonThreadGuildBasedChannel | null>, 
    guildMembers: Collection<string, GuildMember>},
    privateNotification: boolean
}> => {
    if(config.botStarting) throw new Error("Bot is starting");
    let guildMembers: Collection<Snowflake, GuildMember>;
    let guildChannels: Collection<Snowflake, NonThreadGuildBasedChannel | null>;
    await Promise.all([
        guildMembers = await guild.members.fetch(),
        guildChannels = await guild.channels.fetch()
    ]);
    const user = client.user;
    if(!user) throw new Error("Could not find user.");
    return {
        executingUser: user,
        notificationType: NotificationType.SERVER_JOIN,
        guild,
        guildData: {guildChannels, guildMembers},
        privateNotification: true
    }
}
/*
export const checkForOtherAEONChatBots = async (client: Client, guild: Guild): Promise<boolean> => {
    for(const otherClient of clients) {
        if(!otherClient.user) throw new Error(`Couldnt get user for a bot client.`);
        if(!client.user) throw new Error("Couldnt get user for bot client.");
        if(guild.members.cache.has(otherClient.user.id)) {
            if(otherClient.user.id !== client.user.id) {
                const owner = await client.users.fetch(guild.ownerId);
                if(!owner) throw new Error("Could not find guild owner.");
                try {
                    await owner.createDM();
                    await owner.send({content: `${guild.name} already has an Akivili instance, so this one will be removed.`});
                    return true;
                } catch(e) {
                    return true;
                }
            }
        }
    }
    return false;
}*/