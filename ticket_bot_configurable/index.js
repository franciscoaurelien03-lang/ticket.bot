const { Client, GatewayIntentBits, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, AttachmentBuilder } = require("discord.js");
const Database = require('better-sqlite3');
const fs = require('node:fs');
require('dotenv').config();

const db = new Database('guilds.db');
db.pragma('journal_mode = WAL');

// Create table if not exists
db.prepare(`CREATE TABLE IF NOT EXISTS guilds (
  guild_id TEXT PRIMARY KEY,
  title TEXT,
  description TEXT,
  color TEXT,
  category_id TEXT,
  logs_channel_id TEXT,
  staff_role_id TEXT,
  departments TEXT,
  panel_channel_id TEXT,
  panel_message_id TEXT
)`).run();

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

// Helper functions for DB
function getGuild(guildId) {
  const row = db.prepare('SELECT * FROM guilds WHERE guild_id = ?').get(guildId);
  if (!row) {
    const empty = {
      guild_id: guildId,
      title: '🎫 Sistema de Tickets',
      description: 'Clique no botão abaixo para abrir um ticket.',
      color: '#0099ff',
      category_id: null,
      logs_channel_id: null,
      staff_role_id: null,
      departments: JSON.stringify([]),
      panel_channel_id: null,
      panel_message_id: null
    };
    db.prepare(`INSERT INTO guilds (guild_id,title,description,color,category_id,logs_channel_id,staff_role_id,departments,panel_channel_id,panel_message_id)
                VALUES (@guild_id,@title,@description,@color,@category_id,@logs_channel_id,@staff_role_id,@departments,@panel_channel_id,@panel_message_id)`).run(empty);
    return empty;
  }
  row.departments = JSON.parse(row.departments || '[]');
  return row;
}

function updateGuild(guildId, patch) {
  const g = getGuild(guildId);
  const updated = { ...g, ...patch };
  // ensure departments is string
  if (Array.isArray(updated.departments)) updated.departments = JSON.stringify(updated.departments);
  db.prepare(`INSERT INTO guilds (guild_id,title,description,color,category_id,logs_channel_id,staff_role_id,departments,panel_channel_id,panel_message_id)
              VALUES (@guild_id,@title,@description,@color,@category_id,@logs_channel_id,@staff_role_id,@departments,@panel_channel_id,@panel_message_id)
              ON CONFLICT(guild_id) DO UPDATE SET
                title=excluded.title,
                description=excluded.description,
                color=excluded.color,
                category_id=excluded.category_id,
                logs_channel_id=excluded.logs_channel_id,
                staff_role_id=excluded.staff_role_id,
                departments=excluded.departments,
                panel_channel_id=excluded.panel_channel_id,
                panel_message_id=excluded.panel_message_id
              `).run(updated);
}

client.once('ready', () => {
  console.log(`Bot online como ${client.user.tag}!`);
});

// Utility: check admin (Administrator or ManageGuild)
function isAdmin(interaction) {
  try {
    return interaction.member.permissions.has(PermissionFlagsBits.Administrator) || interaction.member.permissions.has(PermissionFlagsBits.ManageGuild);
  } catch (e) {
    return false;
  }
}

// Build the ticket panel (supports departments)
function buildPanel(guildConfig) {
  const embed = new EmbedBuilder()
    .setTitle(guildConfig.title)
    .setDescription(guildConfig.description)
    .setColor(guildConfig.color || '#0099ff');

  const row = new ActionRowBuilder();

  if (guildConfig.departments && guildConfig.departments.length > 0) {
    // Create a button per department (max 5)
    guildConfig.departments.slice(0,5).forEach((d, idx) => {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`abrir_dep_${idx}`)
          .setLabel(d)
          .setStyle(ButtonStyle.Primary)
      );
    });
  } else {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId('abrir_ticket')
        .setLabel('Abrir Ticket')
        .setStyle(ButtonStyle.Primary)
    );
  }

  return { embed, components: [row] };
}

// Handle slash commands
client.on('interactionCreate', async interaction => {
  if (interaction.isChatInputCommand()) {
    const guildId = interaction.guildId;
    const g = getGuild(guildId);

    // ADMIN-ONLY commands - check
    const adminOnlyCommands = [
      'set_painel_titulo','set_painel_descricao','set_painel_cor','set_categoria_tickets','set_canal_logs','set_staff_role',
      'add_departamento','remove_departamento','update_painel'
    ];
    if (adminOnlyCommands.includes(interaction.commandName) && !isAdmin(interaction)) {
      return interaction.reply({ content: 'Você precisa ser administrador (ou ter Manage Server) para usar este comando.', ephemeral: true });
    }

    // Commands
    if (interaction.commandName === 'painel') {
      const panel = buildPanel(g);
      await interaction.reply({ embeds: [panel.embed], components: panel.components });
      return;
    }

    if (interaction.commandName === 'set_painel_titulo') {
      const title = interaction.options.getString('titulo', true);
      updateGuild(guildId, { title });
      await interaction.reply({ content: 'Título do painel atualizado.', ephemeral: true });
      return;
    }

    if (interaction.commandName === 'set_painel_descricao') {
      const desc = interaction.options.getString('descricao', true);
      updateGuild(guildId, { description: desc });
      await interaction.reply({ content: 'Descrição do painel atualizada.', ephemeral: true });
      return;
    }

    if (interaction.commandName === 'set_painel_cor') {
      const color = interaction.options.getString('cor', true);
      updateGuild(guildId, { color });
      await interaction.reply({ content: 'Cor do painel atualizada. Use HEX (ex: #ff9900).', ephemeral: true });
      return;
    }

    if (interaction.commandName === 'set_categoria_tickets') {
      const category = interaction.options.getChannel('categoria', true);
      updateGuild(guildId, { category_id: category.id });
      await interaction.reply({ content: `Categoria de tickets definida: ${category.name}`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'set_canal_logs') {
      const channel = interaction.options.getChannel('canal', true);
      updateGuild(guildId, { logs_channel_id: channel.id });
      await interaction.reply({ content: `Canal de logs definido: ${channel}`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'set_staff_role') {
      const role = interaction.options.getRole('cargo', true);
      updateGuild(guildId, { staff_role_id: role.id });
      await interaction.reply({ content: `Cargo de staff definido: ${role.name}`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'add_departamento') {
      const nome = interaction.options.getString('nome', true);
      g.departments.push(nome);
      updateGuild(guildId, { departments: g.departments });
      await interaction.reply({ content: `Departamento "${nome}" adicionado.`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'remove_departamento') {
      const nome = interaction.options.getString('nome', true);
      const newDeps = g.departments.filter(d => d.toLowerCase() !== nome.toLowerCase());
      updateGuild(guildId, { departments: newDeps });
      await interaction.reply({ content: `Departamento "${nome}" removido (se existia).`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'list_departamentos') {
      const deps = g.departments;
      await interaction.reply({ content: deps.length ? deps.map((d,i)=>`${i+1}. ${d}`).join('\n') : 'Nenhum departamento adicionado.', ephemeral: true });
      return;
    }

    if (interaction.commandName === 'update_painel') {
      // Update stored panel message if possible
      const channel = interaction.options.getChannel('canal');
      let panelChannel = channel;
      if (!panelChannel) panelChannel = interaction.channel;
      const panel = buildPanel(g);
      const sent = await panelChannel.send({ embeds: [panel.embed], components: panel.components });
      updateGuild(guildId, { panel_channel_id: panelChannel.id, panel_message_id: sent.id });
      await interaction.reply({ content: 'Painel enviado e salvo.', ephemeral: true });
      return;
    }

    if (interaction.commandName === 'close') {
      const member = interaction.member;
      const isStaff = (g.staff_role_id && member.roles.cache.has(g.staff_role_id)) || isAdmin(interaction);
      if (!isStaff) return interaction.reply({ content: 'Apenas staff/admin pode fechar tickets.', ephemeral: true });
      const channel = interaction.channel;
      if (!channel.name.startsWith('ticket-')) return interaction.reply({ content: 'Este comando só funciona em canais de ticket.', ephemeral: true });
      await interaction.reply({ content: 'Fechando ticket...', ephemeral: true });

      try {
        const fetched = await channel.messages.fetch({ limit: 100 });
        const msgs = Array.from(fetched.values()).reverse();
        const lines = msgs.map(m => {
          const att = m.attachments.size ? ` [attachments: ${m.attachments.size}]` : '';
          return `${new Date(m.createdTimestamp).toISOString()} - ${m.author.tag}: ${m.content}${att}`;
        }).join('\n');

        if (g.logs_channel_id) {
          const logsCh = await client.channels.fetch(g.logs_channel_id).catch(()=>null);
          if (logsCh) {
            const buffer = Buffer.from(lines || 'Nenhuma mensagem');
            const attachment = new AttachmentBuilder(buffer, { name: `transcript-${channel.id}.txt` });
            await logsCh.send({ content: `Transcrição do ticket ${channel.name}`, files: [attachment] });
          }
        }

        setTimeout(()=> channel.delete().catch(()=>{}), 1000);
      } catch (err) {
        console.error('Erro ao gerar transcrição:', err);
      }
      return;
    }

  } // end isChatInputCommand
});

// Handle button interactions (open ticket)
client.on('interactionCreate', async interaction => {
  if (!interaction.isButton()) return;
  const guildId = interaction.guildId;
  const g = getGuild(guildId);

  if (interaction.customId.startsWith('abrir')) {
    const user = interaction.user;
    const depIdxMatch = interaction.customId.match(/abrir_dep_(\d+)/);
    let depName = null;
    if (depIdxMatch) {
      const idx = parseInt(depIdxMatch[1]);
      depName = (g.departments && g.departments[idx]) || 'Ticket';
    }

    const channelName = `ticket-${user.username}`.toLowerCase().replace(/[^a-z0-9\-]/g, '').slice(0,90);
    const perms = [
      {
        id: interaction.guild.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
      }
    ];
    if (g.staff_role_id) perms.push({ id: g.staff_role_id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] });

    const createOptions = { name: channelName, permissionOverwrites: perms };
    if (g.category_id) createOptions.parent = g.category_id;

    const ticketChannel = await interaction.guild.channels.create(createOptions).catch(err=>{
      console.error('Erro criando canal:', err);
      return null;
    });
    if (!ticketChannel) return interaction.reply({ content: 'Falha ao criar o canal. Verifique permissões.', ephemeral: true });

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('fechar_ticket').setLabel('Fechar Ticket').setStyle(ButtonStyle.Danger)
    );

    await ticketChannel.send({ content: `🎟️ ${user}, seu ticket foi criado. Departamento: ${depName || 'Geral'}`, components: [closeRow] });
    await interaction.reply({ content: `Ticket criado: ${ticketChannel}`, ephemeral: true });

    if (g.logs_channel_id) {
      const logsCh = await client.channels.fetch(g.logs_channel_id).catch(()=>null);
      if (logsCh) logsCh.send(`${user.tag} abriu um ticket: ${ticketChannel}`);
    }
  }

  if (interaction.customId === 'fechar_ticket') {
    const channel = interaction.channel;
    const guildId = interaction.guildId;
    const g = getGuild(guildId);
    const member = interaction.member;
    const isStaff = (g.staff_role_id && member.roles.cache.has(g.staff_role_id)) || isAdmin(interaction);
    if (!isStaff) return interaction.reply({ content: 'Apenas staff/admin pode fechar tickets.', ephemeral: true });
    await interaction.reply({ content: 'Fechando ticket em 2 segundos...', ephemeral: true });
    setTimeout(async () => {
      try {
        const fetched = await channel.messages.fetch({ limit: 100 });
        const msgs = Array.from(fetched.values()).reverse();
        const lines = msgs.map(m => {
          const att = m.attachments.size ? ` [attachments: ${m.attachments.size}]` : '';
          return `${new Date(m.createdTimestamp).toISOString()} - ${m.author.tag}: ${m.content}${att}`;
        }).join('\n');
        if (g.logs_channel_id) {
          const logsCh = await client.channels.fetch(g.logs_channel_id).catch(()=>null);
          if (logsCh) {
            const buffer = Buffer.from(lines || 'Nenhuma mensagem');
            const attachment = new AttachmentBuilder(buffer, { name: `transcript-${channel.id}.txt` });
            await logsCh.send({ content: `Transcrição do ticket ${channel.name}`, files: [attachment] });
          }
        }
      } catch (err) {
        console.error('Erro ao gerar transcrição:', err);
      }
      await channel.delete().catch(()=>{});
    },2000);
  }
});

client.login(process.env.TOKEN);
