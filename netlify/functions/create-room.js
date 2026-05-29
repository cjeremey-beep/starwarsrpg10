const { makeRoomCode, defaultRoom, readRoom, writeRoom, response } = require('./_roomStore');

exports.handler = async function handler(event) {
  try {
    if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed. Use POST.' });
    const body = event.body ? JSON.parse(event.body) : {};
    const hostName = body.hostName || 'Game Master';
    let code = makeRoomCode();
    let attempts = 0;
    while (await readRoom(code, event)) {
      code = makeRoomCode();
      attempts += 1;
      if (attempts > 10) return response(500, { error: 'Could not create a unique room code.' });
    }
    const room = await writeRoom(defaultRoom(code, hostName), event);
    return response(200, { room });
  } catch (error) {
    console.error('CREATE_ROOM_ERROR', error);
    return response(500, { error: 'Create room failed', message: error.message });
  }
};
