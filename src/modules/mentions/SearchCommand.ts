import { ChatInputCommandInteraction, MessageFlags, SharedSlashCommand, SlashCommandBuilder } from 'discord.js';
import SlashCommand from '../../core/commands/commandHandlers/SlashCommand.js';
import BotConfig from '../../core/BotConfig.js';
import { ChannelConfigUtil } from '../../util/ChannelConfigUtil.js';
import { IssueUtil } from '../../util/IssueUtil.js';

export default class SearchCommand extends SlashCommand {
	public build(): SharedSlashCommand {
		return new SlashCommandBuilder()
			.setName( 'search' )
			.setDescription( 'Search for issues in Jira.' )
			.addStringOption( option =>
				option.setName( 'query' )
					.setDescription( 'The query to search for.' )
					.setRequired( true )
			);
	}

	public async run( interaction: ChatInputCommandInteraction ): Promise<boolean> {
		const plainArgs = interaction.options.getString( 'query' )?.replace( /"|<|>|\(|\)/g, '' );

		if ( plainArgs == null ) return false;

		try {
			const searchFilter = `(description ~ "${ plainArgs }" OR summary ~ "${ plainArgs }") AND project in (${ BotConfig.projects.join( ', ' ) })`;
			const preview = await IssueUtil.getSearchPreview( searchFilter, plainArgs, BotConfig.maxSearchResults, interaction.user.id );

			if ( preview === undefined ) {
				await interaction.reply( { components: [IssueUtil.getNoResultsPreview( plainArgs )], flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2] } );
				return true;
			}

			if ( interaction.channel !== null && ChannelConfigUtil.publicSearch( interaction.channel ) ) {
				await interaction.reply( { components: [preview], flags: MessageFlags.IsComponentsV2 } );
			} else {
				await interaction.reply( { components: [preview], flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2] } );
			}
		} catch {
			await interaction.reply( { components: [IssueUtil.getNoResultsPreview( plainArgs )], flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2] } );
			return false;
		}

		return true;
	}
}
