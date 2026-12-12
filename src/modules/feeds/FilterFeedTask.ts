import { IssueUtil } from '../../util/IssueUtil.js';
import { FilterFeedConfig } from '../../core/BotConfig.js';
import { MessageFlags, SendableChannels } from 'discord.js';
import log4js from 'log4js';
import Task from '../../core/tasks/Task.js';
import { NewsUtil } from '../../util/NewsUtil.js';
import MojiraBot from '../../core/MojiraBot.js';
import { LoggerUtil } from '../../util/LoggerUtil.js';

export default class FilterFeedTask extends Task {
	private static logger = log4js.getLogger( 'FilterFeedTask' );
	private static lastRunRegex = /\{\{lastRun\}\}/g;

	private feedConfig: FilterFeedConfig;
	private channel: SendableChannels;
	private jql: string;
	private filterFeedEmoji: string;
	private publish: boolean;

	// Issues held back for next preview
	private heldTickets: string[] = [];

	private lastRun: number = 0;

	constructor( feedConfig: FilterFeedConfig, channel: SendableChannels ) {
		super();

		this.feedConfig = feedConfig;
		this.channel = channel;
		this.jql = feedConfig.jql;
		this.filterFeedEmoji = feedConfig.filterFeedEmoji;
		this.publish = feedConfig.publish ?? false;
	}

	protected async init(): Promise<void> {
		this.lastRun = new Date().valueOf();
	}

	protected async run(): Promise<void> {
		let unknownTickets: string[];

		try {
			const searchResults = await MojiraBot.jira.issueSearch.searchForIssuesUsingJqlEnhancedSearch( {
				jql: this.jql.replace( FilterFeedTask.lastRunRegex, this.lastRun.toString() ),
				fields: ['key'],
			} );

			if ( !searchResults.issues ) {
				FilterFeedTask.logger.error( `[${ this.id }] Error: no issues returned by JIRA` );
				return;
			}

			unknownTickets = searchResults.issues.map( ( { key } ) => key );
		} catch ( err ) {
			FilterFeedTask.logger.error( `[${ this.id }] Error when searching for issues. ${ LoggerUtil.shortenJiraError( err ) }` );
			return;
		}

		// Held issues first, those past compact limit held for next preview
		const tickets = [...new Set( [...this.heldTickets, ...unknownTickets] )];
		unknownTickets = tickets.slice( 0, IssueUtil.listedIssues );
		const heldTickets = tickets.slice( unknownTickets.length );

		try {
			if ( unknownTickets.length ) {
				const filterFeedMessage = await this.channel.send( {
					flags: MessageFlags.IsComponentsV2,
					components: [await IssueUtil.getFeedPreview( unknownTickets, this.feedConfig )],
				} );

				if ( this.publish ) {
					NewsUtil.publishMessage( filterFeedMessage ).catch( err => {
						FilterFeedTask.logger.error( `[${ this.id }] Error when publishing message`, err );
					} );
				}

				if ( this.filterFeedEmoji !== undefined ) {
					await filterFeedMessage.react( this.filterFeedEmoji );
				}
			}
		} catch ( error ) {
			FilterFeedTask.logger.error( `[${ this.id }] Could not send Discord message`, error );
			return;
		}

		this.heldTickets = heldTickets;
		this.lastRun = new Date().valueOf();
	}

	public asString(): string {
		return `FilterFeedTask[#${ this.id }]`;
	}
}
