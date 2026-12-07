import { EmbedBuilder, TextBasedChannel } from 'discord.js';
import BotConfig from '../core/BotConfig.js';
import { SingleMention } from '../modules/mentions/SingleMention.js';
import { MultipleMention } from '../modules/mentions/MultipleMention.js';

export class IssueUtil {
	/** Pattern matching issue ID of configured projects in "issueid" group */
	public static get pattern(): string {
		return `(?<issueid>(?:${ BotConfig.projects.join( '|' ) })-\\d+)`;
	}

	/** Regex matching issue IDs in text, respecting required and forbidden prefix */
	public static getMentionRegex(): RegExp {
		return new RegExp( `(?<=^|[^${ BotConfig.forbiddenTicketPrefix }])(?<=${ BotConfig.requiredTicketPrefix })(${ this.pattern })`, 'g' );
	}

	/** Regex matching bug tracker issue links */
	public static getLinkRegex(): RegExp {
		return new RegExp( `https?://bugs\\.mojang\\.com/(?:browse|projects/\\w+/issues)/${ this.pattern }`, 'g' );
	}

	/** Embed previewing single issue with details, or several as list */
	public static getPreview( issues: string[], channel: TextBasedChannel ): Promise<EmbedBuilder> {
		return issues.length === 1 ? new SingleMention( issues[0], channel ).getEmbed() : new MultipleMention( issues ).getEmbed();
	}
}
