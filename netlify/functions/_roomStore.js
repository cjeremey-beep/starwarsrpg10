const { connectLambda, getStore } = require('@netlify/blobs');

const STORE_NAME = 'galaxy-of-legends-rooms';

function getRoomStore(event) {
  if (event) connectLambda(event);
  return getStore(STORE_NAME);
}

function makeRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

function defaultRoom(code, hostName = 'Game Master') {
  return {
    code,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    players: [{ id: 'gm', name: hostName, role: 'Game Master', health: 5, force: 3, heroTokens: 2 }],
    diceLog: [],
    missionLog: [{ at: new Date().toISOString(), who: 'System', text: 'Room created. Gather your heroes and begin the opening crawl.' }],
    party: { sharedHealth: 5, forcePool: 3, heroTokens: 2, credits: 100 },
    gm: { scene: 'Opening Cantina Escape', threat: 1, round: 1, notes: 'Stormtroopers enter the cantina. The heroes must escape with the Kyber clue.' },
    gameState: { currentAct: 'Act 1 - Escape from Tatooine', objective: 'Escape Mos Sola Outpost and reach the Starling Falcon.' }
  };
}

async function readRoom(code, event) {
  const store = getRoomStore(event);
  const room = await store.get(code, { type: 'json' });
  return room || null;
}

async function writeRoom(room, event) {
  const store = getRoomStore(event);
  const nextRoom = { ...room, updatedAt: new Date().toISOString() };
  await store.setJSON(nextRoom.code, nextRoom);
  return nextRoom;
}

function response(statusCode, data) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify(data)
  };
}

module.exports = { makeRoomCode, defaultRoom, readRoom, writeRoom, response };
