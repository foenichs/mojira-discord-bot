import { EmbedBuilder, Message, SendableChannels } from 'discord.js';
import Command from '../../core/commands/commandHandlers/Command.js';
import BotConfig from '../../core/BotConfig.js';
import { ChannelConfigUtil } from '../../util/ChannelConfigUtil.js';
import { IssueUtil } from '../../util/IssueUtil.js';

export default class MentionCommand extends Command {
	public test( messageText: string ): boolean | string[] {

		// replace all issues posted in the form of a link from the search either with a mention or remove them
		if ( !BotConfig.ticketUrlsCauseEmbed || BotConfig.requiredTicketPrefix ) {
			messageText = messageText.replace(
				IssueUtil.getLinkRegex(),
				BotConfig.ticketUrlsCauseEmbed ? `${ BotConfig.requiredTicketPrefix }$1` : ''
			);
		}

		if ( !BotConfig.quotedTicketsCauseEmbed ) {
			messageText = messageText
				.split( '\n' )
				.filter( line => !line.startsWith( '> ' ) )
				.join( '\n' );
		}

		const issues = new Set( Array.from( messageText.matchAll( IssueUtil.getMentionRegex() ), match => match[1] ) );
		return issues.size ? Array.from( issues ) : false;
	}

	public async run( message: Message, args: string[] ): Promise<boolean> {
		if ( ChannelConfigUtil.mentionsDisabled( message.channel ) || !message.channel.isSendable() ) return false;

		let embed: EmbedBuilder;
		try {
			embed = await IssueUtil.getPreview( args, message.channel );
		} catch ( error ) {
			const { message: errorMessage } = error as Error;
			Command.logger.info( `Error when retrieving issue information: ${ errorMessage }` );
			try {
				await message.channel.send( `${ message.author } ${ errorMessage }` );
			} catch ( discordError ) {
				Command.logger.error( discordError );
			}
			return false;
		}

		embed.setFooter( { text: message.author.tag, iconURL: message.author.avatarURL() ?? undefined } )
			.setTimestamp( message.createdAt );

		const onlyIssueId = new RegExp( `^\\s*${ BotConfig.requiredTicketPrefix }${ IssueUtil.pattern }\\s*$` ).test( message.content );
		const onlyIssueUrl = new RegExp( `^\\s*https?://bugs\\.mojang\\.com/browse/${ IssueUtil.pattern }\\s*$` ).test( message.content );
		const shouldDelete = message.deletable && ( onlyIssueId || ( BotConfig.ticketUrlsCauseEmbed && onlyIssueUrl ) );

		try {
			await MentionCommand.send( message, message.channel, embed, shouldDelete );
		} catch ( err ) {
			Command.logger.error( err );
			return false;
		}

		if ( shouldDelete ) {
			try {
				await message.delete();
			} catch ( err ) {
				Command.logger.error( err );
			}
		}

		return true;
	}

	/**
	 * Sends embed, taking over message's reply and its ping if message gets deleted
	 */
	private static async send( message: Message, channel: SendableChannels, embed: EmbedBuilder, copyReply: boolean ): Promise<void> {
		const replyTo = copyReply && message.reference?.messageId ? await message.fetchReference().catch( () => undefined ) : undefined;
		if ( replyTo ) {
			await replyTo.reply( { embeds: [embed], allowedMentions: { repliedUser: message.mentions.users.has( replyTo.author.id ) } } );
		} else {
			await channel.send( { embeds: [embed] } );
		}
	}

	public asString( args: string[] ): string {
		return '[mention] ' + args.join( ', ' );
	}
}
