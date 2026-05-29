const { readRoom, writeRoom, response } = require('./_roomStore');

function cleanText(value, fallback = '') {
  return String(value || fallback).slice(0, 500);
}

exports.handler = async function handler(event) {
  try {
    if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed. Use POST.' });
    const body = event.body ? JSON.parse(event.body) : {};
    const code = String(body.code || '').toUpperCase().trim();
    if (!code) return response(400, { error: 'Missing room code.' });
    const room = await readRoom(code, event);
    if (!room) return response(404, { error: 'Room not found.' });

    const action = body.action;
    if (action === 'join') {
      const name = cleanText(body.name, 'Player').slice(0, 40);
      const id = cleanText(body.id, `${Date.now()}`).slice(0, 80);
      const existing = room.players.find((player) => player.id === id);
      if (!existing) room.players.push({ id, name, role: 'Hero', health: 5, force: 0, heroTokens: 1 });
      room.missionLog.push({ at: new Date().toISOString(), who: 'System', text: `${name} joined the table.` });
    }

    if (action === 'roll') {
      const name = cleanText(body.name, 'Player').slice(0, 40);
      const reason = cleanText(body.reason, 'Action roll').slice(0, 80);
      const roll = Math.floor(Math.random() * 6) + 1;
      const result = roll === 1 ? 'Critical Failure' : roll <= 3 ? 'Failure' : roll <= 5 ? 'Success' : 'Heroic Success';
      room.diceLog.unshift({ at: new Date().toISOString(), name, reason, roll, result });
      room.diceLog = room.diceLog.slice(0, 20);
      room.missionLog.push({ at: new Date().toISOString(), who: name, text: `rolled ${roll}: ${result} for ${reason}.` });
    }

    if (action === 'log') {
      room.missionLog.push({ at: new Date().toISOString(), who: cleanText(body.name, 'Player').slice(0, 40), text: cleanText(body.text, '') });
    }

    if (action === 'party') {
      room.party = { ...room.party, ...body.party };
    }

    if (action === 'gm') {
      room.gm = { ...room.gm, ...body.gm };
      if (body.gameState) room.gameState = { ...room.gameState, ...body.gameState };
    }

    room.missionLog = room.missionLog.slice(-80);
    const saved = await writeRoom(room, event);
    return response(200, { room: saved });
  } catch (error) {
    console.error('UPDATE_ROOM_ERROR', error);
    return response(500, { error: 'Update room failed', message: error.message });
  }
};
