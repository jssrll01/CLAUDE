# DISCORD BOTS SKILLS
Checked: 2026-12-26. Verify in the Discord developer change log.

## Purpose
Build Discord bots with slash commands, correct intents, least permissions and safe moderation actions. A verified result answers within the time limit and cannot be abused to ping or escalate.

## Scope & Triggers
- **Use when:** Discord bots, slash commands, buttons, events, roles.
- **Do NOT use when:** other chat platforms.

## 1. Non-Negotiable Guardrails
- Bot token in environment only; reset if leaked.
- Never request Administrator.
- Enable only needed intents.
- Check the invoking member's permission for every privileged action.
- Disable mass mentions: `allowedMentions: { parse: [] }`.
- Self-bots (automating a user account) are forbidden.

## 2. Platform Changes To Respect
- Privileged intent review is based on users reached: under 10,000 you can toggle them in the portal; at 10,000 you apply, and reapply yearly.
- Pinning needs `PIN_MESSAGES`; creating events needs `CREATE_EVENTS`; creating emoji or stickers needs `CREATE_GUILD_EXPRESSIONS`.
- Since 2026-11-16, channels a bot cannot view are hidden or obfuscated.

## 3. Setup
```sh
npm install discord.js
```
Portal: create application → bot → token → OAuth2 URL with `bot` and `applications.commands` scopes and minimal permissions.

## 4. Register Commands
```js
// register.js
import { REST, Routes, SlashCommandBuilder } from "discord.js";

const commands = [
  new SlashCommandBuilder().setName("order").setDescription("Check an order")
    .addStringOption((o) => o.setName("number").setDescription("Order number").setRequired(true)),
].map((c) => c.toJSON());

const rest = new REST().setToken(process.env.DISCORD_TOKEN);
await rest.put(Routes.applicationGuildCommands(process.env.APP_ID, process.env.GUILD_ID), { body: commands });
```
Guild commands for testing; `applicationCommands` for global release. Register on change, not on every start.

## 5. Bot
```js
import { Client, Events, GatewayIntentBits, MessageFlags } from "discord.js";

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  allowedMentions: { parse: [] },
});

client.once(Events.ClientReady, (c) => console.log(`ready ${c.user.tag}`));

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  try {
    if (interaction.commandName === "order") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const number = interaction.options.getString("number", true);
      await interaction.editReply(await orderStatus(interaction.user.id, number));
    }
  } catch (err) {
    console.error(err);
    const body = { content: "Something went wrong.", flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.followUp(body);
    else await interaction.reply(body);
  }
});

client.login(process.env.DISCORD_TOKEN);
```
- Acknowledge within 3 seconds or defer. Follow-ups work for 15 minutes.

## 6. Buttons, Menus, Modals
```js
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
const row = new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`confirm:${userId}`).setLabel("Confirm").setStyle(ButtonStyle.Danger)
);
```
- `customId` up to 100 characters; verify the clicking user.
- Components stay after restarts: route by `customId`, keep state in a database.
- Modals collect short forms.

## 7. Intents
| Intent | Needed for |
|---|---|
| Guilds | basic slash command bot |
| GuildMessages | message events |
| MessageContent (privileged) | reading message text |
| GuildMembers (privileged) | join and leave events |
Prefer slash commands so MessageContent is unnecessary.

## 8. HTTP Interactions Alternative
Serverless bots receive interactions by webhook: verify the Ed25519 signature (`X-Signature-Ed25519`, `X-Signature-Timestamp`) on the raw body with a maintained library, answer PING, respond in 3 seconds. No gateway events in this mode.

## 9. Permissions and Moderation
- Set `setDefaultMemberPermissions` and still check at run time.
- Respect role hierarchy: the bot cannot act on roles above its own.
- Log moderation actions with actor, target and reason.
- Confirm destructive bulk actions.

## 10. Limits and Hosting
- Messages up to 2000 characters.
- Let the library handle rate limits; never loop requests.
- Gateway bots need an always-on process; free sleeping hosts disconnect.
- Graceful shutdown calls `client.destroy()`.

## 11. Verification Checklist
- [ ] Commands answer quickly and on errors.
- [ ] Unauthorized member is refused.
- [ ] `@everyone` in input pings nobody.
- [ ] Only listed intents enabled.

## Gotchas
- **"The application did not respond":** defer first.
- **Error 4014 on login:** intent not enabled in the portal.
- **Missing Permissions 50013:** channel overwrite or role order.
- **Commands missing:** not registered or invite lacks `applications.commands`.
