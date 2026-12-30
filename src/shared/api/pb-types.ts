/**
* This file was @generated using pocketbase-typegen
*/

import type PocketBase from 'pocketbase'
import type { RecordService } from 'pocketbase'

export const Collections = {
	Authorigins: "_authOrigins",
	Externalauths: "_externalAuths",
	Mfas: "_mfas",
	Otps: "_otps",
	Superusers: "_superusers",
	AccessLinks: "access_links",
	AiConnections: "ai_connections",
	Events: "events",
	Notes: "notes",
	OtherStages: "other_stages",
	Posts: "posts",
	ProjectLayouts: "project_layouts",
	ProjectTasks: "project_tasks",
	Projects: "projects",
	PromoTemplates: "promo_templates",
	PushDevices: "push_devices",
	PushEvents: "push_events",
	PushKeys: "push_keys",
	SongStages: "song_stages",
	Songs: "songs",
	StageTemplates: "stage_templates",
	StoredFiles: "stored_files",
	Tasks: "tasks",
	Users: "users",
	VideoPosts: "video_posts",
	VideoStages: "video_stages",
	Videos: "videos",
} as const
export type Collections = typeof Collections[keyof typeof Collections]

// Alias types for improved usability
export type IsoDateString = string
export type IsoAutoDateString = string & { readonly autodate: unique symbol }
export type RecordIdString = string
export type FileNameString = string & { readonly filename: unique symbol }
export type HTMLString = string

type ExpandType<T> = unknown extends T
	? T extends unknown
		? { expand?: unknown }
		: { expand: T }
	: { expand: T }

// System fields
export type BaseSystemFields<T = unknown> = {
	id: RecordIdString
	collectionId: string
	collectionName: Collections
} & ExpandType<T>

export type AuthSystemFields<T = unknown> = {
	email: string
	emailVisibility: boolean
	username: string
	verified: boolean
} & BaseSystemFields<T>

// Record types for each collection

export type AuthoriginsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	fingerprint: string
	id: string
	recordRef: string
	updated: IsoAutoDateString
}

export type ExternalauthsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	provider: string
	providerId: string
	recordRef: string
	updated: IsoAutoDateString
}

export type MfasRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	method: string
	recordRef: string
	updated: IsoAutoDateString
}

export type OtpsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	password: string
	recordRef: string
	sentTo?: string
	updated: IsoAutoDateString
}

export type SuperusersRecord = {
	created: IsoAutoDateString
	email: string
	emailVisibility?: boolean
	id: string
	password: string
	tokenKey: string
	updated: IsoAutoDateString
	verified?: boolean
}

export const AccessLinksKindOptions = {
	"invite": "invite",
	"password": "password",
} as const
export type AccessLinksKindOptions = typeof AccessLinksKindOptions[keyof typeof AccessLinksKindOptions]

export const AccessLinksRoleOptions = {
	"editor": "editor",
	"contributor": "contributor",
	"commenter": "commenter",
	"viewer": "viewer",
} as const
export type AccessLinksRoleOptions = typeof AccessLinksRoleOptions[keyof typeof AccessLinksRoleOptions]
export type AccessLinksRecord = {
	author: RecordIdString
	can_upload?: boolean
	created: IsoAutoDateString
	expires_at: IsoDateString
	id: string
	kind: AccessLinksKindOptions
	name?: string
	project?: RecordIdString
	role?: AccessLinksRoleOptions
	token_hash: string
	updated: IsoAutoDateString
	user?: RecordIdString
}

export const AiConnectionsKindOptions = {
	"key": "key",
	"oauth": "oauth",
} as const
export type AiConnectionsKindOptions = typeof AiConnectionsKindOptions[keyof typeof AiConnectionsKindOptions]
export type AiConnectionsRecord<Tcode_request = unknown> = {
	code_hash?: string
	code_request?: null | Tcode_request
	created: IsoAutoDateString
	expires_at?: IsoDateString
	generation?: number
	id: string
	key_hash?: string
	kind: AiConnectionsKindOptions
	last_used_at?: IsoDateString
	name: string
	rotated_at?: IsoDateString
	secret?: string
	user: RecordIdString
}

export const EventsRepeatOptions = {
	"day": "day",
	"week": "week",
	"two_weeks": "two_weeks",
	"month": "month",
	"year": "year",
} as const
export type EventsRepeatOptions = typeof EventsRepeatOptions[keyof typeof EventsRepeatOptions]

export const EventsRepeatDaysOptions = {
	"mon": "mon",
	"tue": "tue",
	"wed": "wed",
	"thu": "thu",
	"fri": "fri",
	"sat": "sat",
	"sun": "sun",
} as const
export type EventsRepeatDaysOptions = typeof EventsRepeatDaysOptions[keyof typeof EventsRepeatDaysOptions]
export type EventsRecord<Treminders = unknown, Tskipped = unknown> = {
	author: RecordIdString
	created: IsoAutoDateString
	day: IsoDateString
	end_day?: IsoDateString
	end_time?: string
	everyone?: boolean
	id: string
	muted?: RecordIdString[]
	next_remind_at?: IsoDateString
	participants?: RecordIdString[]
	project: RecordIdString
	reminders?: null | Treminders
	repeat?: EventsRepeatOptions
	repeat_days?: EventsRepeatDaysOptions[]
	repeat_until?: IsoDateString
	skipped?: null | Tskipped
	start_time?: string
	text?: string
	timezone: string
	title: string
	updated: IsoAutoDateString
}

export const NotesVisibilityOptions = {
	"project": "project",
	"private": "private",
	"selected": "selected",
} as const
export type NotesVisibilityOptions = typeof NotesVisibilityOptions[keyof typeof NotesVisibilityOptions]
export type NotesRecord<Taudio_names = unknown, Tfile_info = unknown> = {
	audio?: FileNameString[]
	audio_names?: null | Taudio_names
	author: RecordIdString
	became_song?: RecordIdString
	created: IsoAutoDateString
	file_info?: null | Tfile_info
	files?: FileNameString[]
	id: string
	images?: FileNameString[]
	other?: boolean
	other_stage?: RecordIdString
	project?: RecordIdString
	project_task?: RecordIdString
	recipients?: RecordIdString[]
	song?: RecordIdString
	stage?: RecordIdString
	text?: string
	updated: IsoAutoDateString
	video?: RecordIdString
	video_stage?: RecordIdString
	visibility: NotesVisibilityOptions
}

export const OtherStagesStatusOptions = {
	"not_started": "not_started",
	"in_progress": "in_progress",
	"done": "done",
	"skipped": "skipped",
} as const
export type OtherStagesStatusOptions = typeof OtherStagesStatusOptions[keyof typeof OtherStagesStatusOptions]
export type OtherStagesRecord<Tsubsteps = unknown> = {
	assignees?: RecordIdString[]
	created: IsoAutoDateString
	deadline?: IsoDateString
	id: string
	position?: number
	project: RecordIdString
	project_task: RecordIdString
	status: OtherStagesStatusOptions
	substeps?: null | Tsubsteps
	title: string
	updated: IsoAutoDateString
}

export const PostsStatusOptions = {
	"idea": "idea",
	"preparing": "preparing",
	"ready": "ready",
	"published": "published",
} as const
export type PostsStatusOptions = typeof PostsStatusOptions[keyof typeof PostsStatusOptions]

export const PostsAnchorOptions = {
	"date": "date",
	"release": "release",
} as const
export type PostsAnchorOptions = typeof PostsAnchorOptions[keyof typeof PostsAnchorOptions]
export type PostsRecord<Tplatforms = unknown> = {
	anchor?: PostsAnchorOptions
	assignees?: RecordIdString[]
	author: RecordIdString
	created: IsoAutoDateString
	date?: IsoDateString
	id: string
	offset?: number
	platforms?: null | Tplatforms
	project: RecordIdString
	song?: RecordIdString
	status: PostsStatusOptions
	text?: string
	title: string
	updated: IsoAutoDateString
}

export type ProjectLayoutsRecord<Tlayout = unknown> = {
	created: IsoAutoDateString
	id: string
	layout?: null | Tlayout
	updated: IsoAutoDateString
	user: RecordIdString
}

export const ProjectTasksStatusOptions = {
	"not_started": "not_started",
	"active": "active",
	"paused": "paused",
	"done": "done",
} as const
export type ProjectTasksStatusOptions = typeof ProjectTasksStatusOptions[keyof typeof ProjectTasksStatusOptions]
export type ProjectTasksRecord = {
	created: IsoAutoDateString
	id: string
	position?: number
	project: RecordIdString
	status: ProjectTasksStatusOptions
	title: string
	updated: IsoAutoDateString
}

export const ProjectsDirectionsOptions = {
	"music": "music",
	"video": "video",
	"other": "other",
} as const
export type ProjectsDirectionsOptions = typeof ProjectsDirectionsOptions[keyof typeof ProjectsDirectionsOptions]
export type ProjectsRecord<Tlinks = unknown> = {
	avatar?: FileNameString
	calendar_enabled?: boolean
	commenters?: RecordIdString[]
	contributors?: RecordIdString[]
	created: IsoAutoDateString
	directions: ProjectsDirectionsOptions[]
	editors?: RecordIdString[]
	id: string
	links?: null | Tlinks
	music_release_enabled?: boolean
	name: string
	owner: RecordIdString
	people?: RecordIdString[]
	updated: IsoAutoDateString
	uploaders?: RecordIdString[]
	viewers?: RecordIdString[]
}

export const PromoTemplatesDirectionOptions = {
	"music": "music",
	"video": "video",
} as const
export type PromoTemplatesDirectionOptions = typeof PromoTemplatesDirectionOptions[keyof typeof PromoTemplatesDirectionOptions]

export const PromoTemplatesAnchorOptions = {
	"date": "date",
	"main": "main",
} as const
export type PromoTemplatesAnchorOptions = typeof PromoTemplatesAnchorOptions[keyof typeof PromoTemplatesAnchorOptions]
export type PromoTemplatesRecord<Tplatforms = unknown> = {
	account?: string
	anchor?: PromoTemplatesAnchorOptions
	comment?: string
	created: IsoAutoDateString
	date?: IsoDateString
	direction: PromoTemplatesDirectionOptions
	id: string
	offset?: number
	platforms?: null | Tplatforms
	project: RecordIdString
	time?: string
	timezone?: string
	title: string
	updated: IsoAutoDateString
}

export type PushDevicesRecord = {
	auth: string
	created: IsoAutoDateString
	endpoint: string
	id: string
	p256dh: string
	user: RecordIdString
}

export const PushEventsKindOptions = {
	"assign": "assign",
	"mention": "mention",
	"event_new": "event_new",
	"event_moved": "event_moved",
	"event_cancelled": "event_cancelled",
} as const
export type PushEventsKindOptions = typeof PushEventsKindOptions[keyof typeof PushEventsKindOptions]
export type PushEventsRecord<Tdetails = unknown> = {
	actor: RecordIdString
	collection: string
	created: IsoAutoDateString
	day?: string
	details?: null | Tdetails
	id: string
	kind: PushEventsKindOptions
	project: RecordIdString
	record: string
	user: RecordIdString
}

export type PushKeysRecord = {
	id: string
	private_key: string
	public_key: string
}

export const SongStagesStatusOptions = {
	"not_started": "not_started",
	"in_progress": "in_progress",
	"done": "done",
	"skipped": "skipped",
} as const
export type SongStagesStatusOptions = typeof SongStagesStatusOptions[keyof typeof SongStagesStatusOptions]
export type SongStagesRecord<Tsubsteps = unknown> = {
	assignees?: RecordIdString[]
	created: IsoAutoDateString
	deadline?: IsoDateString
	id: string
	position?: number
	song: RecordIdString
	status: SongStagesStatusOptions
	substeps?: null | Tsubsteps
	title: string
	updated: IsoAutoDateString
}

export const SongsStatusOptions = {
	"not_started": "not_started",
	"active": "active",
	"paused": "paused",
	"done": "done",
	"sent": "sent",
	"released": "released",
} as const
export type SongsStatusOptions = typeof SongsStatusOptions[keyof typeof SongsStatusOptions]
export type SongsRecord = {
	bandlink?: string
	bpm?: number
	covers?: FileNameString[]
	created: IsoAutoDateString
	id: string
	key?: string
	lyrics?: string
	main_cover?: string
	position?: number
	project: RecordIdString
	release_audio?: FileNameString
	release_audio_name?: string
	release_cover?: FileNameString
	status: SongsStatusOptions
	target_release?: IsoDateString
	title: string
	updated: IsoAutoDateString
}

export const StageTemplatesDirectionOptions = {
	"music": "music",
	"video": "video",
} as const
export type StageTemplatesDirectionOptions = typeof StageTemplatesDirectionOptions[keyof typeof StageTemplatesDirectionOptions]
export type StageTemplatesRecord<Tsubsteps = unknown> = {
	created: IsoAutoDateString
	direction: StageTemplatesDirectionOptions
	id: string
	position?: number
	project: RecordIdString
	substeps?: null | Tsubsteps
	title: string
	updated: IsoAutoDateString
}

export type StoredFilesRecord = {
	collection: string
	created: IsoAutoDateString
	file: string
	id: string
	record: string
	size?: number
	user?: RecordIdString
}

export type TasksRecord = {
	assignees?: RecordIdString[]
	author: RecordIdString
	created: IsoAutoDateString
	done?: boolean
	done_at?: IsoDateString
	due?: IsoDateString
	id: string
	project?: RecordIdString
	song?: RecordIdString
	title: string
	updated: IsoAutoDateString
	video?: RecordIdString
}

export type UsersRecord = {
	avatar?: FileNameString
	can_create_projects?: boolean
	created: IsoAutoDateString
	deleted?: boolean
	disabled?: boolean
	email?: string
	emailVisibility?: boolean
	id: string
	invited_by?: RecordIdString
	is_admin?: boolean
	name: string
	password: string
	tokenKey: string
	totp_enabled?: boolean
	totp_pending?: string
	totp_secret?: string
	totp_step?: number
	updated: IsoAutoDateString
	username: string
	verified?: boolean
}

export const VideoPostsStatusOptions = {
	"idea": "idea",
	"preparing": "preparing",
	"ready": "ready",
	"published": "published",
} as const
export type VideoPostsStatusOptions = typeof VideoPostsStatusOptions[keyof typeof VideoPostsStatusOptions]

export const VideoPostsAnchorOptions = {
	"date": "date",
	"main": "main",
} as const
export type VideoPostsAnchorOptions = typeof VideoPostsAnchorOptions[keyof typeof VideoPostsAnchorOptions]
export type VideoPostsRecord = {
	account: string
	anchor?: VideoPostsAnchorOptions
	assignees?: RecordIdString
	author: RecordIdString
	created: IsoAutoDateString
	date?: IsoDateString
	id: string
	offset?: number
	preview?: FileNameString
	project: RecordIdString
	scheduled_at?: IsoDateString
	source_template?: string
	status: VideoPostsStatusOptions
	text?: string
	time?: string
	timezone?: string
	title: string
	updated: IsoAutoDateString
	url?: string
	video: RecordIdString
}

export const VideoStagesStatusOptions = {
	"not_started": "not_started",
	"in_progress": "in_progress",
	"done": "done",
	"skipped": "skipped",
} as const
export type VideoStagesStatusOptions = typeof VideoStagesStatusOptions[keyof typeof VideoStagesStatusOptions]
export type VideoStagesRecord<Tsubsteps = unknown> = {
	assignees?: RecordIdString[]
	created: IsoAutoDateString
	deadline?: IsoDateString
	id: string
	position?: number
	status: VideoStagesStatusOptions
	substeps?: null | Tsubsteps
	title: string
	updated: IsoAutoDateString
	video: RecordIdString
}

export const VideosStatusOptions = {
	"not_started": "not_started",
	"active": "active",
	"paused": "paused",
	"done": "done",
} as const
export type VideosStatusOptions = typeof VideosStatusOptions[keyof typeof VideosStatusOptions]

export const VideosAspectOptions = {
	"16:9": "16:9",
	"9:16": "9:16",
	"1:1": "1:1",
	"4:3": "4:3",
} as const
export type VideosAspectOptions = typeof VideosAspectOptions[keyof typeof VideosAspectOptions]
export type VideosRecord<Tmaterials = unknown> = {
	aspect?: VideosAspectOptions
	created: IsoAutoDateString
	description?: string
	id: string
	main_publication?: RecordIdString
	materials?: null | Tmaterials
	position?: number
	preview?: FileNameString
	project: RecordIdString
	script?: string
	song?: RecordIdString
	status: VideosStatusOptions
	title: string
	updated: IsoAutoDateString
}

// Response types include system fields and match responses from the PocketBase API
export type AuthoriginsResponse<Texpand = unknown> = Required<AuthoriginsRecord> & BaseSystemFields<Texpand>
export type ExternalauthsResponse<Texpand = unknown> = Required<ExternalauthsRecord> & BaseSystemFields<Texpand>
export type MfasResponse<Texpand = unknown> = Required<MfasRecord> & BaseSystemFields<Texpand>
export type OtpsResponse<Texpand = unknown> = Required<OtpsRecord> & BaseSystemFields<Texpand>
export type SuperusersResponse<Texpand = unknown> = Required<SuperusersRecord> & AuthSystemFields<Texpand>
export type AccessLinksResponse<Texpand = unknown> = Required<AccessLinksRecord> & BaseSystemFields<Texpand>
export type AiConnectionsResponse<Tcode_request = unknown, Texpand = unknown> = Required<AiConnectionsRecord<Tcode_request>> & BaseSystemFields<Texpand>
export type EventsResponse<Treminders = unknown, Tskipped = unknown, Texpand = unknown> = Required<EventsRecord<Treminders, Tskipped>> & BaseSystemFields<Texpand>
export type NotesResponse<Taudio_names = unknown, Tfile_info = unknown, Texpand = unknown> = Required<NotesRecord<Taudio_names, Tfile_info>> & BaseSystemFields<Texpand>
export type OtherStagesResponse<Tsubsteps = unknown, Texpand = unknown> = Required<OtherStagesRecord<Tsubsteps>> & BaseSystemFields<Texpand>
export type PostsResponse<Tplatforms = unknown, Texpand = unknown> = Required<PostsRecord<Tplatforms>> & BaseSystemFields<Texpand>
export type ProjectLayoutsResponse<Tlayout = unknown, Texpand = unknown> = Required<ProjectLayoutsRecord<Tlayout>> & BaseSystemFields<Texpand>
export type ProjectTasksResponse<Texpand = unknown> = Required<ProjectTasksRecord> & BaseSystemFields<Texpand>
export type ProjectsResponse<Tlinks = unknown, Texpand = unknown> = Required<ProjectsRecord<Tlinks>> & BaseSystemFields<Texpand>
export type PromoTemplatesResponse<Tplatforms = unknown, Texpand = unknown> = Required<PromoTemplatesRecord<Tplatforms>> & BaseSystemFields<Texpand>
export type PushDevicesResponse<Texpand = unknown> = Required<PushDevicesRecord> & BaseSystemFields<Texpand>
export type PushEventsResponse<Tdetails = unknown, Texpand = unknown> = Required<PushEventsRecord<Tdetails>> & BaseSystemFields<Texpand>
export type PushKeysResponse<Texpand = unknown> = Required<PushKeysRecord> & BaseSystemFields<Texpand>
export type SongStagesResponse<Tsubsteps = unknown, Texpand = unknown> = Required<SongStagesRecord<Tsubsteps>> & BaseSystemFields<Texpand>
export type SongsResponse<Texpand = unknown> = Required<SongsRecord> & BaseSystemFields<Texpand>
export type StageTemplatesResponse<Tsubsteps = unknown, Texpand = unknown> = Required<StageTemplatesRecord<Tsubsteps>> & BaseSystemFields<Texpand>
export type StoredFilesResponse<Texpand = unknown> = Required<StoredFilesRecord> & BaseSystemFields<Texpand>
export type TasksResponse<Texpand = unknown> = Required<TasksRecord> & BaseSystemFields<Texpand>
export type UsersResponse<Texpand = unknown> = Required<UsersRecord> & AuthSystemFields<Texpand>
export type VideoPostsResponse<Texpand = unknown> = Required<VideoPostsRecord> & BaseSystemFields<Texpand>
export type VideoStagesResponse<Tsubsteps = unknown, Texpand = unknown> = Required<VideoStagesRecord<Tsubsteps>> & BaseSystemFields<Texpand>
export type VideosResponse<Tmaterials = unknown, Texpand = unknown> = Required<VideosRecord<Tmaterials>> & BaseSystemFields<Texpand>

// Types containing all Records and Responses, useful for creating typing helper functions

export type CollectionRecords = {
	_authOrigins: AuthoriginsRecord
	_externalAuths: ExternalauthsRecord
	_mfas: MfasRecord
	_otps: OtpsRecord
	_superusers: SuperusersRecord
	access_links: AccessLinksRecord
	ai_connections: AiConnectionsRecord
	events: EventsRecord
	notes: NotesRecord
	other_stages: OtherStagesRecord
	posts: PostsRecord
	project_layouts: ProjectLayoutsRecord
	project_tasks: ProjectTasksRecord
	projects: ProjectsRecord
	promo_templates: PromoTemplatesRecord
	push_devices: PushDevicesRecord
	push_events: PushEventsRecord
	push_keys: PushKeysRecord
	song_stages: SongStagesRecord
	songs: SongsRecord
	stage_templates: StageTemplatesRecord
	stored_files: StoredFilesRecord
	tasks: TasksRecord
	users: UsersRecord
	video_posts: VideoPostsRecord
	video_stages: VideoStagesRecord
	videos: VideosRecord
}

export type CollectionResponses = {
	_authOrigins: AuthoriginsResponse
	_externalAuths: ExternalauthsResponse
	_mfas: MfasResponse
	_otps: OtpsResponse
	_superusers: SuperusersResponse
	access_links: AccessLinksResponse
	ai_connections: AiConnectionsResponse
	events: EventsResponse
	notes: NotesResponse
	other_stages: OtherStagesResponse
	posts: PostsResponse
	project_layouts: ProjectLayoutsResponse
	project_tasks: ProjectTasksResponse
	projects: ProjectsResponse
	promo_templates: PromoTemplatesResponse
	push_devices: PushDevicesResponse
	push_events: PushEventsResponse
	push_keys: PushKeysResponse
	song_stages: SongStagesResponse
	songs: SongsResponse
	stage_templates: StageTemplatesResponse
	stored_files: StoredFilesResponse
	tasks: TasksResponse
	users: UsersResponse
	video_posts: VideoPostsResponse
	video_stages: VideoStagesResponse
	videos: VideosResponse
}

// Utility types for create/update operations

type ProcessCreateAndUpdateFields<T> = Omit<{
	// Omit AutoDate fields
	[K in keyof T as Extract<T[K], IsoAutoDateString> extends never ? K : never]: 
		// Convert FileNameString to File
		T[K] extends infer U ? 
			U extends (FileNameString | FileNameString[]) ? 
				U extends any[] ? File[] : File 
			: U
		: never
}, 'id'>

// Create type for Auth collections
export type CreateAuth<T> = {
	id?: RecordIdString
	email: string
	emailVisibility?: boolean
	password: string
	passwordConfirm: string
	verified?: boolean
} & ProcessCreateAndUpdateFields<T>

// Create type for Base collections
export type CreateBase<T> = {
	id?: RecordIdString
} & ProcessCreateAndUpdateFields<T>

// Update type for Auth collections
export type UpdateAuth<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof AuthSystemFields>
> & {
	email?: string
	emailVisibility?: boolean
	oldPassword?: string
	password?: string
	passwordConfirm?: string
	verified?: boolean
}

// Update type for Base collections
export type UpdateBase<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof BaseSystemFields>
>

// Get the correct create type for any collection
export type Create<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? CreateAuth<CollectionRecords[T]>
		: CreateBase<CollectionRecords[T]>

// Get the correct update type for any collection
export type Update<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? UpdateAuth<CollectionRecords[T]>
		: UpdateBase<CollectionRecords[T]>

// Type for usage with type asserted PocketBase instance
// https://github.com/pocketbase/js-sdk#specify-typescript-definitions

export type TypedPocketBase = {
	collection<T extends keyof CollectionResponses>(
		idOrName: T
	): RecordService<CollectionResponses[T]>
} & PocketBase
