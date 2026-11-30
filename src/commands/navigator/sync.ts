import { Command } from '../../structures/command';
import { 
    Embed, 
    GuildTextBasedChannel, 
} from 'discord.js'
import { databaseManager } from '../../structures/database';
import { Logger } from '../../logger';
import { metrics } from '../../structures/metrics';
import { TimeSpanMetricLabel } from '../../types/metrics';
import { NetworkJoinOptions, RunOptions } from '../../types/command';
import { permissionHandler } from '../../functions/permission-handler';
import { errorHandler } from '../../structures/error-handler';
import { ErrorNames, InteractionTypes } from '../../types/error-handler';
import { BroadcastRecord } from '../../types/database'
import { PermissionLevels } from '../../types/permission-handler';
import { config } from '../../const';
import { readEmbedData } from '../../utils/embed-caching';

const logger = new Logger('ConfigureCmd');

// TODO: test
export const configureChecks = async (options: RunOptions) => {
    if (!options.interaction.guild) throw new Error(ErrorNames.NO_GUILD);

    const permissionCheck = await permissionHandler.checkForPermission(
        options.interaction.user,
        {local: false, onlyLocal: false},
        options.interaction.guild,
        [],
        PermissionLevels.NAVIGATOR);
        
    if(!permissionCheck.status) {
        await options.interaction.reply({ content: permissionCheck.message, flags: "Ephemeral" });
        throw new Error(ErrorNames.NO_PERMISSIONS);
    }

    const broadcasts = await databaseManager.getBroadcasts();
    const embeds = await readEmbedData();
    await configureCommand(options, broadcasts, embeds);
}


export default new Command({
    name: 'sync',
    description: 'Makes sure info embeds are synced.',
    options: [],
    
    run: async (options) => {
        const metricId = metrics.start(TimeSpanMetricLabel.CMD_BAN);
        try {
            await configureChecks(options);
        } catch(e) {
            await errorHandler.showError({
                error: e as Error,
                user: options.interaction.user,
                interactionType: InteractionTypes.SYNC
            });
            logger.error(`Got error during ${options.interaction.commandName} command.`, e as Error, options.client.user?.id);
        }
        metrics.stop(metricId);
    }
});

export const configureCommand = async (
    options: RunOptions,
    broadcasts: BroadcastRecord[],
    embeds: Embed[]
) => {
    const matchingBroadcastRecords = broadcasts.filter((broadcast) => broadcast.channelType === NetworkJoinOptions.INFO);
    await Promise.allSettled(matchingBroadcastRecords.map(async (broadcastRecord) => {
        const webhook = config.activeWebhooks.find((webhook) => webhook.id === broadcastRecord.webhookId);
        if(!webhook) throw new Error(ErrorNames.NO_WEBHOOK);
        const broadCastChannel = webhook.channel;
        if (!broadCastChannel) throw new Error(ErrorNames.NO_CHANNEL);
        const guildMessage = (await (broadCastChannel as GuildTextBasedChannel).messages.fetch()).find((message) => message.webhookId === webhook.id);
        if (!guildMessage) {
            await webhook.send({embeds: embeds});
        } else {
            await webhook.editMessage(guildMessage, { embeds: embeds});
        }
    })).catch((e) => {
        throw e;
    });
    await options.interaction.reply({content: "Embeds synced", flags: 'Ephemeral'});
}