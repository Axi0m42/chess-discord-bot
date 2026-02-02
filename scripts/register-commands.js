/**
 * Script to register Discord slash commands
 *
 * Usage:
 *   DISCORD_BOT_TOKEN=your_token DISCORD_APPLICATION_ID=your_app_id node scripts/register-commands.js
 *
 * Or use environment variables from .env file
 */

const DISCORD_API_BASE = 'https://discord.com/api/v10';

const COMMANDS = [
  {
    name: 'newgame',
    description: 'Start a new chess game against the bot',
    options: [
      {
        name: 'color',
        description: 'Choose your color (random if not specified)',
        type: 3, // STRING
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
        type: 3, // STRING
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
        type: 4, // INTEGER
        required: true,
        min_value: 1,
        max_value: 20,
      },
    ],
  },
];

async function registerCommands() {
  const token = process.env.DISCORD_BOT_TOKEN;
  const applicationId = process.env.DISCORD_APPLICATION_ID;

  if (!token || !applicationId) {
    console.error('Error: DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID environment variables are required');
    console.error('');
    console.error('Usage:');
    console.error('  DISCORD_BOT_TOKEN=your_token DISCORD_APPLICATION_ID=your_app_id node scripts/register-commands.js');
    process.exit(1);
  }

  const url = `${DISCORD_API_BASE}/applications/${applicationId}/commands`;

  console.log('Registering Discord slash commands...');
  console.log(`Application ID: ${applicationId}`);
  console.log(`Commands to register: ${COMMANDS.map(c => c.name).join(', ')}`);
  console.log('');

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': `Bot ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(COMMANDS),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Error registering commands: ${response.status} ${response.statusText}`);
      console.error(errorText);
      process.exit(1);
    }

    const result = await response.json();
    console.log('Commands registered successfully!');
    console.log('');
    console.log('Registered commands:');
    result.forEach(cmd => {
      console.log(`  /${cmd.name} - ${cmd.description}`);
    });
    console.log('');
    console.log('Note: It may take up to an hour for global commands to appear in all servers.');
    console.log('For testing, you can register guild-specific commands which update instantly.');
  } catch (error) {
    console.error('Failed to register commands:', error);
    process.exit(1);
  }
}

registerCommands();
