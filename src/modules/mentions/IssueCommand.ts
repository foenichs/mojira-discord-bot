import { EmbedBuilder, escapeMarkdown, ChatInputCommandInteraction, MessageFlagsBitField, SlashCommandBuilder, SharedSlashCommand } from 'discord.js';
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
		let embed: EmbedBuilder | undefined;
		let error: string | undefined;
		if ( invalid !== undefined ) {
			error = `**${ escapeMarkdown( invalid ) }** isn't a valid issue ID.`;
		} else {
			try {
				embed = await IssueUtil.getPreview( issues, interaction.channel );
			} catch ( err ) {
				error = ( err as Error ).message;
			}
		}

		if ( embed === undefined ) {
			try {
				await interaction.reply( { content: error, flags: [MessageFlagsBitField.Flags.Ephemeral] } );
			} catch ( err ) {
				SlashCommand.logger.error( err );
				return false;
			}
			return true;
		}

		embed.setFooter( { text: interaction.user.tag, iconURL: interaction.user.avatarURL() ?? undefined } )
			.setTimestamp( interaction.createdAt );

		try {
			await interaction.reply( { embeds: [embed] } );
		} catch ( err ) {
			SlashCommand.logger.error( err );
			return false;
		}

		return true;
	}
}
