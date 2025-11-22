const { REST, Routes } = require("discord.js");
require("dotenv").config();
const fs = require('node:fs');

const commands = JSON.parse(fs.readFileSync('./commands.json', 'utf8'));

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('Registrando comandos globais...');
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );
    console.log('Comandos registrados com sucesso!');
  } catch (err) {
    console.error(err);
  }
})();