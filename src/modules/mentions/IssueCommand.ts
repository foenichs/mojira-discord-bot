import { escapeMarkdown, ChatInputCommandInteraction, InteractionReplyOptions, MessageFlags, MessageFlagsBitField, SlashCommandBuilder, SharedSlashCommand } from 'discord.js';
import { ChannelConfigUtil } from '../../util/ChannelConfigUtil.js';
import { IssueUtil } from '../../util/IssueUtil.js';
import SlashCommand from '../../core/commands/commandHandlers/SlashCommand.js';

export default class IssueCommand extends SlashCommand {
	public build(): SharedSlashCommand {
		return new SlashCommandBuilder()
			.setName( 'issue' )
			.setDescription( 'Preview issues from the bug tracker.' )
			.addStringOption( option =>
				option.setName( 'ids' )
					.setDescription( 'One or more issue IDs separated by commas or spaces' )
					.setRequired( true )
			);
	}

	public async run( interaction: ChatInputCommandInteraction ): Promise<boolean> {
		if ( interaction.channel === null ) return false;

		if ( ChannelConfigUtil.commandsDisabled( interaction.channel ) ) return false;

		const input = interaction.options.getString( 'ids', true );
		const issues = input.split( /[\s,]+/ ).filter( issue => issue );
		const issueRegex = new RegExp( `^${ IssueUtil.pattern }$` );

		const invalid = issues.length ? issues.find( issue => !issueRegex.test( issue ) ) : input;
		let preview: InteractionReplyOptions | undefined;
		let error: string | undefined;
		if ( invalid !== undefined ) {
			error = `**${ escapeMarkdown( invalid ) }** isn't a valid issue ID.`;
		} else {
			try {
				const container = issues.length === 1
					? await IssueUtil.getPreview( issues[0], interaction.user.id )
					: await IssueUtil.getListPreview( issues, interaction.user.id );
				preview = { components: [container], flags: MessageFlags.IsComponentsV2 };
			} catch ( err ) {
				error = ( err as Error ).message;
			}
		}

		if ( preview === undefined ) {
			try {
				await interaction.reply( { content: error, flags: [MessageFlagsBitField.Flags.Ephemeral] } );
			} catch ( err ) {
				SlashCommand.logger.error( err );
				return false;
			}
			return true;
		}

		try {
			await interaction.reply( preview );
		} catch ( err ) {
			SlashCommand.logger.error( err );
			return false;
		}

		return true;
	}
}
