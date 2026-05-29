const { readRoom, response } = require('./_roomStore');

exports.handler = async function handler(event) {
  try {
    if (event.httpMethod !== 'GET') return response(405, { error: 'Method not allowed. Use GET.' });
    const code = (event.queryStringParameters && event.queryStringParameters.code || '').toUpperCase().trim();
    if (!code) return response(400, { error: 'Missing room code.' });
    const room = await readRoom(code, event);
    if (!room) return response(404, { error: 'Room not found.' });
    return response(200, { room });
  } catch (error) {
    console.error('GET_ROOM_ERROR', error);
    return response(500, { error: 'Get room failed', message: error.message });
  }
};
