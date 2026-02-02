/**
 * Discord slash command definitions for the chess bot
 *
 * These commands are registered with Discord's API and appear
 * in the slash command menu when users type /
 */

/**
 * Discord interaction types
 */
export const InteractionType = {
  PING: 1,
  APPLICATION_COMMAND: 2,
  MESSAGE_COMPONENT: 3,
  APPLICATION_COMMAND_AUTOCOMPLETE: 4,
  MODAL_SUBMIT: 5,
} as const;

/**
 * Discord interaction response types
 */
export const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
  DEFERRED_UPDATE_MESSAGE: 6,
  UPDATE_MESSAGE: 7,
  APPLICATION_COMMAND_AUTOCOMPLETE_RESULT: 8,
  MODAL: 9,
} as const;

/**
 * Discord message flags
 */
export const InteractionResponseFlags = {
  EPHEMERAL: 64,
} as const;

/**
 * Discord component types for MESSAGE_COMPONENT interactions
 */
export const ComponentType = {
  ACTION_ROW: 1,
  BUTTON: 2,
  STRING_SELECT: 3,
  TEXT_INPUT: 4,
  USER_SELECT: 5,
  ROLE_SELECT: 6,
  MENTIONABLE_SELECT: 7,
  CHANNEL_SELECT: 8,
} as const;

/**
 * Discord button styles
 */
export const ButtonStyle = {
  PRIMARY: 1,    // Blurple
  SECONDARY: 2,  // Gray
  SUCCESS: 3,    // Green
  DANGER: 4,     // Red
  LINK: 5,       // Gray with link icon (requires url, not custom_id)
} as const;

/**
 * Discord command option types
 */
export const ApplicationCommandOptionType = {
  SUB_COMMAND: 1,
  SUB_COMMAND_GROUP: 2,
  STRING: 3,
  INTEGER: 4,
  BOOLEAN: 5,
  USER: 6,
  CHANNEL: 7,
  ROLE: 8,
  MENTIONABLE: 9,
  NUMBER: 10,
  ATTACHMENT: 11,
} as const;

/**
 * Slash command definitions
 */
export const COMMANDS = [
  {
    name: 'newgame',
    description: 'Start a new chess game against the bot',
    options: [
      {
        name: 'color',
        description: 'Choose your color (random if not specified)',
        type: ApplicationCommandOptionType.STRING,
        required: false,
        choices: [
          { name: 'White', value: 'white' },
          { name: 'Black', value: 'black' },
        ],
      },
    ],
  },
  {
    name: 'move',
    description: 'Make a chess move',
    options: [
      {
        name: 'notation',
        description: 'Your move in algebraic notation (e.g., e4, Nf3, O-O)',
        type: ApplicationCommandOptionType.STRING,
        required: true,
      },
    ],
  },
  {
    name: 'board',
    description: 'Display the current board position',
  },
  {
    name: 'stats',
    description: 'View your chess statistics',
  },
  {
    name: 'resign',
    description: 'Resign the current game',
  },
  {
    name: 'level',
    description: 'View your current ELO level',
  },
  {
    name: 'skill',
    description: 'Set the bot difficulty level',
    options: [
      {
        name: 'level',
        description: 'Bot skill level (1-20, where 20 is strongest)',
        type: ApplicationCommandOptionType.INTEGER,
        required: true,
        min_value: 1,
        max_value: 20,
      },
    ],
  },
] as const;

/**
 * Command names as a type
 */
export type CommandName = (typeof COMMANDS)[number]['name'];


/**
 * Discord message structure (partial, for component interactions)
 */
export interface DiscordMessage {
  id: string;
  channel_id: string;
  content?: string;
  embeds?: DiscordEmbed[];
  components?: ActionRow[];
}

/**
 * Discord embed structure
 */
export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
  footer?: {
    text: string;
    icon_url?: string;
  };
  image?: {
    url: string;
  };
  thumbnail?: {
    url: string;
  };
  timestamp?: string;
}

/**
 * Discord action row component
 */
export interface ActionRow {
  type: typeof ComponentType.ACTION_ROW;
  components: (Button | SelectMenu)[];
}

/**
 * Discord button component
 */
export interface Button {
  type: typeof ComponentType.BUTTON;
  style: number;
  label?: string;
  emoji?: {
    id?: string;
    name?: string;
    animated?: boolean;
  };
  custom_id?: string;  // Required for non-link buttons
  url?: string;        // Required for link buttons
  disabled?: boolean;
}

/**
 * Discord select menu component
 */
export interface SelectMenu {
  type: typeof ComponentType.STRING_SELECT;
  custom_id: string;
  placeholder?: string;
  min_values?: number;
  max_values?: number;
  disabled?: boolean;
  options: SelectOption[];
}

/**
 * Discord select menu option
 */
export interface SelectOption {
  label: string;
  value: string;
  description?: string;
  emoji?: {
    id?: string;
    name?: string;
    animated?: boolean;
  };
  default?: boolean;
}

/**
 * Discord interaction structure
 */
export interface DiscordInteraction {
  id: string;
  type: number;
  application_id: string;
  token: string;
  version: number;
  channel_id?: string;
  guild_id?: string;
  member?: {
    user: DiscordUser;
    nick?: string;
    roles: string[];
    permissions: string;
  };
  user?: DiscordUser;
  // For APPLICATION_COMMAND interactions
  data?: {
    id: string;
    name: string;
    options?: InteractionOption[];
    // For MESSAGE_COMPONENT interactions
    component_type?: number;
    custom_id?: string;
    values?: string[];  // For select menus
  };
  // The original message (for MESSAGE_COMPONENT interactions)
  message?: DiscordMessage;
}

export interface DiscordUser {
  id: string;
  username: string;
  discriminator: string;
  global_name?: string;
  avatar?: string;
}

export interface InteractionOption {
  name: string;
  type: number;
  value?: string | number | boolean;
  options?: InteractionOption[];
}

/**
 * Get the user from an interaction (works for both guild and DM)
 */
export function getInteractionUser(interaction: DiscordInteraction): DiscordUser | null {
  return interaction.member?.user ?? interaction.user ?? null;
}

/**
 * Get an option value from interaction data
 */
export function getOptionValue<T = string>(
  interaction: DiscordInteraction,
  optionName: string
): T | undefined {
  const option = interaction.data?.options?.find((opt) => opt.name === optionName);
  return option?.value as T | undefined;
}

/**
 * Create a JSON response for Discord interactions
 */
export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Create a text response for Discord interactions
 */
export function textResponse(content: string, ephemeral = false): Response {
  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content,
      flags: ephemeral ? InteractionResponseFlags.EPHEMERAL : 0,
    },
  });
}

/**
 * Create a deferred response (for long operations)
 */
export function deferredResponse(ephemeral = false): Response {
  return jsonResponse({
    type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      flags: ephemeral ? InteractionResponseFlags.EPHEMERAL : 0,
    },
  });
}

/**
 * Create a PONG response for Discord's ping
 */
export function pongResponse(): Response {
  return jsonResponse({
    type: InteractionResponseType.PONG,
  });
}

/**
 * Create an embed response with an image
 */
export function embedWithImageResponse(
  title: string,
  description: string,
  imageUrl?: string,
  ephemeral = false
): Response {
  const embed: Record<string, unknown> = {
    title,
    description,
    color: 0x5865f2, // Discord blurple
  };

  if (imageUrl) {
    embed.image = { url: imageUrl };
  }

  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [embed],
      flags: ephemeral ? InteractionResponseFlags.EPHEMERAL : 0,
    },
  });
}

/**
 * Create a response with embeds AND button components
 */
export function embedWithComponentsResponse(
  embeds: DiscordEmbed[],
  components: ActionRow[],
  ephemeral = false
): Response {
  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds,
      components,
      flags: ephemeral ? InteractionResponseFlags.EPHEMERAL : 0,
    },
  });
}

/**
 * Create an UPDATE_MESSAGE response to modify the original message
 * Used for MESSAGE_COMPONENT interactions
 */
export function updateMessageResponse(
  embeds?: DiscordEmbed[],
  components?: ActionRow[],
  content?: string
): Response {
  return jsonResponse({
    type: InteractionResponseType.UPDATE_MESSAGE,
    data: {
      content,
      embeds,
      components,
    },
  });
}

/**
 * Create a deferred UPDATE_MESSAGE response
 * Use this for long-running component interactions that need to update the original message
 */
export function deferredUpdateResponse(): Response {
  return jsonResponse({
    type: InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
  });
}

/**
 * Helper to create a button component
 */
export function createButton(options: {
  customId: string;
  label?: string;
  style?: number;
  emoji?: { name?: string; id?: string };
  disabled?: boolean;
}): Button {
  return {
    type: ComponentType.BUTTON,
    style: options.style ?? ButtonStyle.PRIMARY,
    custom_id: options.customId,
    label: options.label,
    emoji: options.emoji,
    disabled: options.disabled,
  };
}

/**
 * Helper to create a link button component
 */
export function createLinkButton(options: {
  url: string;
  label?: string;
  emoji?: { name?: string; id?: string };
  disabled?: boolean;
}): Button {
  return {
    type: ComponentType.BUTTON,
    style: ButtonStyle.LINK,
    url: options.url,
    label: options.label,
    emoji: options.emoji,
    disabled: options.disabled,
  };
}

/**
 * Helper to create an action row with buttons
 */
export function createActionRow(components: (Button | SelectMenu)[]): ActionRow {
  return {
    type: ComponentType.ACTION_ROW,
    components,
  };
}

/**
 * Parse a custom_id string into action and parameters
 * Format: "action_param1_param2_..."
 */
export function parseCustomId(customId: string): { action: string; params: string[] } {
  const parts = customId.split('_');
  const action = parts[0] || '';
  const params = parts.slice(1);
  return { action, params };
}
