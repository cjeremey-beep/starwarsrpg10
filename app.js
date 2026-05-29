const $ = (id) => document.getElementById(id);
const api = {
  create: '/.netlify/functions/create-room',
  get: (code) => `/.netlify/functions/get-room?code=${encodeURIComponent(code)}`,
  update: '/.netlify/functions/update-room'
};

let currentRoom = localStorage.getItem('gol_room') || '';
let playerId = localStorage.getItem('gol_player_id');
if (!playerId) {
  playerId = `player_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  localStorage.setItem('gol_player_id', playerId);
}
let pollTimer = null;
let sessionName = localStorage.getItem('gol_session_name') || '';
let sessionRole = localStorage.getItem('gol_session_role') || '';
let currentSceneIndex = Number(localStorage.getItem('gol_scene_index') || 0);

function setSession(name, role) {
  sessionName = name;
  sessionRole = role;
  localStorage.setItem('gol_session_name', sessionName);
  localStorage.setItem('gol_session_role', sessionRole);
  if ($('playerName')) $('playerName').value = sessionName;
  renderIdentity();
}

function getTypedName() {
  return ($('playerName').value || '').trim();
}

function currentActorName() {
  const typed = getTypedName();
  if (typed && typed !== 'Game Master') return typed;
  if (sessionName) return sessionName;
  return sessionRole === 'Game Master' ? 'Game Master' : 'Player';
}

function renderIdentity() {
  const el = $('identityStatus');
  if (!el) return;
  if (!sessionRole) {
    el.textContent = 'Role: not assigned yet. Create a room to become Game Master, or join a room as a player.';
    return;
  }
  el.textContent = `You are ${sessionName || 'Unnamed'} (${sessionRole}). Rolls and log entries will use this name.`;
}

if ($('playerName') && sessionName) $('playerName').value = sessionName;
renderIdentity();

const gmScenes = [
  {
    act: 'Setup', title: 'Table Setup and Hero Introductions', objective: 'Create heroes and establish why the team is together.', threat: 0,
    read: 'Before our story begins, each of you is already known somewhere in the galaxy. Maybe you are brave, clever, strange, lucky, powerful, or ridiculous. Tonight, your choices will decide the fate of the Kyber Core.',
    gm: ['Have each player say their hero name, species, class, and one thing their hero is famous for.', 'Give every hero 5 Health. Jedi begin with 3 Force Points. Give the group 2 Hero Tokens.', 'Explain that a 4 or higher usually succeeds on a d6. A 6 does something extra awesome.'],
    ask: ['What does your hero look like when they enter a cantina?', 'Who in the group does your hero already trust?', 'What is one funny or cool thing your hero always carries?'],
    rolls: ['No rolls required unless players want to show off. Let a fun intro stunt succeed automatically.'],
    success: 'The group is ready. Move to the Mos Sola cantina.', fail: 'There is no failure in setup. Keep it moving and make everyone feel important.', next: 'Go to Scene 1: Cantina Warning.'
  },
  {
    act: 'Act 1', title: 'Scene 1 - The Cantina Warning', objective: 'Receive Master Venn’s warning before enemies arrive.', threat: 1,
    read: 'Twin suns bake the dusty streets of Mos Sola Outpost. Inside the Rusted Bantha Cantina, alien music crackles from old speakers, droids roll between tables, and suspicious strangers pretend not to stare. An old traveler in brown robes sits near your table. His voice is low: “Heroes, listen carefully. Lord Malvek has found the path to the Kyber Core. If he reaches it first, whole worlds may fall into shadow.”',
    gm: ['Speak as Master Venn: old, urgent, kind.', 'Give the heroes a tiny holo-map showing a jungle planet and a glowing crystal symbol.', 'Before they can ask too many questions, start the raid.'],
    ask: ['Do you trust Master Venn?', 'Where do you hide the holo-map?', 'What does your hero do when the cantina doors slam open?'],
    rolls: ['Persuade Master Venn for more details: 4+ reveals “The Kyber Key is hidden in a jungle temple.”', 'Scan the cantina: 4+ notices stormtroopers surrounding the building.', 'Hide the holo-map quickly: 4+ prevents enemies from seeing it.'],
    success: 'The heroes understand the mission and keep the map safe.', fail: 'A stormtrooper spots the map and shouts, “They have the Jedi clue!” Increase Threat by 1.', next: 'Go to Scene 2: Stormtrooper Raid.'
  },
  {
    act: 'Act 1', title: 'Scene 2 - Stormtrooper Raid', objective: 'Escape the cantina with the holo-map.', threat: 2,
    read: 'White-armored stormtroopers burst through the doors. “Nobody move!” shouts their commander. The band keeps playing for three awkward notes before diving behind a piano-sized alien drum. Tables flip, drinks spill, and a tiny service droid screams, “Not again!”',
    gm: ['Use 3 stormtroopers for 1-2 players, 5 stormtroopers for 3-4 players, or 7 for a larger group.', 'Stormtroopers have 1 Health each and miss often.', 'Do not trap the kids. Give them at least three exits: kitchen, front door, roof ladder.'],
    ask: ['Do you fight, hide, distract, sneak, or run?', 'What object in the cantina do you use creatively?', 'Who grabs Master Venn or the holo-map?'],
    rolls: ['Blaster/lightsaber attack: 4+ defeats one stormtrooper.', 'Create a distraction: 4+ gives everyone Advantage to escape.', 'Sneak through the kitchen: 4+ avoids the commander.', 'Force Push tables or enemies: spend 1 Force Point or roll 4+.'],
    success: 'The heroes escape into the streets. Award 1 Hero Token for a funny or brave plan.', fail: 'The heroes still escape, but one takes 1 damage, loses a piece of gear, or is chased by extra troopers.', next: 'Go to Scene 3: Speeder Chase.'
  },
  {
    act: 'Act 1', title: 'Scene 3 - Speeder Chase Across the Dunes', objective: 'Reach the Starling Falcon before the patrol catches the party.', threat: 2,
    read: 'The heroes leap onto battered speeders as alarms echo through Mos Sola. The desert opens before you: rolling dunes, rusted moisture towers, a crawling sandcrawler, and a patrol of troopers racing behind you in a cloud of dust.',
    gm: ['Run three chase rounds. Each player describes one action per round.', 'On each round, add one obstacle: market carts, sandcrawler, canyon gap, bantha herd, sinkhole, or stormtrooper checkpoint.', 'After three successful group moments, they reach the ship.'],
    ask: ['Who drives?', 'Who shoots or distracts the troopers?', 'Who watches for shortcuts?', 'What risky stunt do you attempt?'],
    rolls: ['Pilot through danger: 4+ avoids damage.', 'Shoot pursuing bikes: 4+ removes one pursuer.', 'Navigate shortcut: 4+ skips an obstacle.', 'Repair a damaged speeder while moving: 5+.'],
    success: 'The party reaches the Starling Falcon and blasts off. Award 1 Hero Token if someone rescued another player.', fail: 'The ship still launches, but it starts with 1 Hull damage or a tracking beacon attached.', next: 'Go to Scene 4: First Hyperspace Jump.'
  },
  {
    act: 'Act 1', title: 'Scene 4 - First Hyperspace Jump', objective: 'Escape orbit and decode the holo-map.', threat: 1,
    read: 'The Starling Falcon rattles like a bucket of bolts as it punches through the atmosphere. Red warning lights blink. Behind you, TIE fighters scream out of the clouds. Ahead, the holo-map flickers and projects a jungle world labeled: Yavora Prime.',
    gm: ['Assign ship roles: Pilot, Gunner, Engineer, Navigator.', 'Let each role matter once.', 'The jump succeeds after two successful ship actions.'],
    ask: ['Who pilots?', 'Who mans the turret?', 'Who fixes the smoking console?', 'Who decodes the holo-map?'],
    rolls: ['Pilot evasive maneuvers: 4+ avoids fighter fire.', 'Gunner shot: 4+ destroys or drives off one fighter.', 'Engineer repair: 4+ restores shields or removes damage.', 'Navigator jump calculation: 4+ reaches Yavora Prime safely.'],
    success: 'The heroes jump to hyperspace. The cockpit glows blue-white as stars stretch into lines.', fail: 'They still jump, but arrive near an asteroid field or with a damaged system.', next: 'Go to Scene 5: Jungle Landing.'
  },
  {
    act: 'Act 2', title: 'Scene 5 - Jungle Landing on Yavora Prime', objective: 'Find the hidden Jedi temple entrance.', threat: 1,
    read: 'Yavora Prime is a world of enormous trees, glowing vines, misty waterfalls, and birds with crystal feathers. The ship lands in a clearing. Somewhere beyond the jungle, the Kyber Key waits inside an ancient Jedi temple.',
    gm: ['Make the jungle magical, not scary.', 'Give each player one exploration moment.', 'Three clues reveal the temple: carved stones, humming vines, and a stream flowing uphill.'],
    ask: ['Who leads the way?', 'What does your hero notice first?', 'How do you protect the group from jungle hazards?'],
    rolls: ['Track temple signs: 4+ finds carvings.', 'Survive quicksand/vines: 4+ avoids delay.', 'Scan plants/ruins: 4+ reveals the path.', 'Calm a small creature: 4+ it guides the party.'],
    success: 'The heroes find a stone door covered in glowing symbols.', fail: 'They find the door, but a jungle creature follows them or someone loses 1 Health to a hazard.', next: 'Go to Scene 6: The Crystal Door Puzzle.'
  },
  {
    act: 'Act 2', title: 'Scene 6 - The Crystal Door Puzzle', objective: 'Open the Jedi temple without triggering the trap.', threat: 1,
    read: 'A circular stone door blocks the way. Four crystal symbols glow across it: Courage, Wisdom, Patience, and Hope. A message appears in blue light: “The path opens only when heroes stand together.”',
    gm: ['Let the players solve with roleplay, not exact logic.', 'The intended solution is for different heroes to touch different symbols and say how they help the team.', 'Wrong attempts trigger harmless but dramatic temple effects.'],
    ask: ['Which symbol does your hero choose?', 'How has your hero shown that virtue?', 'Do you open it carefully or dramatically?'],
    rolls: ['Understand symbols: 4+ gives a hint.', 'Use the Force: 4+ senses the right order.', 'Droid scan: 4+ detects the trap.', 'Teamwork speech: automatically works if everyone participates.'],
    success: 'The door opens and warm blue light spills out. Award 1 Hero Token for teamwork.', fail: 'The door opens, but stone guardians awaken behind them.', next: 'Go to Scene 7: The Mire Fang.'
  },
  {
    act: 'Act 2', title: 'Scene 7 - The Mire Fang', objective: 'Get past the jungle beast without losing the Kyber clue.', threat: 2,
    read: 'Inside the temple courtyard, mossy statues surround a pool of glowing water. Suddenly the pool erupts. A giant lizard-like beast, the Mire Fang, rises with vines tangled around its horns and lets out a roar that shakes dust from the ruins.',
    gm: ['The Mire Fang has 3 Health.', 'Its weakness is bright light, music, kindness, or clever distraction.', 'Players can fight, scare, calm, feed, trap, or befriend it.'],
    ask: ['Do you attack, calm it, distract it, or run?', 'What does your hero notice about its behavior?', 'Who protects the smallest or most vulnerable hero?'],
    rolls: ['Attack: 4+ deals 1 damage, 6 deals 2.', 'Bright light distraction: 4+ gives Advantage.', 'Beast control/calm: 5+ ends the fight peacefully.', 'Dodge tail swipe: 4+ avoids 1 damage.'],
    success: 'The Mire Fang retreats or becomes an ally. The path to the inner temple opens.', fail: 'The heroes pass, but one takes 1 damage or the beast damages their gear.', next: 'Go to Scene 8: Jedi Trials.'
  },
  {
    act: 'Act 2', title: 'Scene 8 - Jedi Trials and Force Visions', objective: 'Each hero faces a personal test and earns the Kyber Key.', threat: 1,
    read: 'The inner temple is silent. Blue figures of ancient Jedi appear like moonlight. One speaks: “The Kyber Key is not won by strength alone. Each hero must face what waits inside their own heart.”',
    gm: ['Give every player a short personal vision.', 'Keep it positive. Test fear, anger, selfishness, impatience, or doubt.', 'A player succeeds by describing a brave or kind choice. Rolls are optional.'],
    ask: ['What fear does your hero see?', 'Who or what gives your hero courage?', 'What lesson does your hero learn?'],
    rolls: ['Face fear: 4+ earns a vision clue.', 'Help another hero in their vision: automatic Hero Token.', 'Use Force or wisdom: 4+ reveals Lord Malvek’s ice fortress.', 'Failing a trial does not block progress; it creates a future complication.'],
    success: 'The heroes receive the Kyber Key, a glowing crystal compass pointing toward Valkyros.', fail: 'They receive the key, but Lord Malvek senses them through the Force.', next: 'Go to Scene 9: Hunters at the Temple.'
  },
  {
    act: 'Act 3', title: 'Scene 9 - Hunters at the Temple', objective: 'Escape Lord Malvek’s bounty hunters.', threat: 3,
    read: 'As the Kyber Key rises from its pedestal, the temple doors explode inward. Armored bounty hunters step through the smoke. Their leader says, “Lord Malvek pays extra if you are brought in alive. But accidents happen.”',
    gm: ['Use 2-4 bounty hunters, each with 2 Health.', 'The hunters use nets, stun blasts, jetpacks, and smoke bombs.', 'The goal is escape, not defeating everyone.'],
    ask: ['Who grabs the Kyber Key?', 'Do you fight or flee?', 'What part of the temple do you use against the hunters?'],
    rolls: ['Fight a hunter: 4+ deals 1 damage.', 'Swing across vines/ruins: 4+ escapes position.', 'Hack hunter gear: 5+ disables a jetpack or net launcher.', 'Set a temple trap: 4+ blocks pursuit.'],
    success: 'The heroes escape to the Starling Falcon with the Kyber Key.', fail: 'They escape, but a hunter plants a tracker or captures an NPC ally.', next: 'Go to Scene 10: Asteroid Ambush.'
  },
  {
    act: 'Act 3', title: 'Scene 10 - Asteroid Ambush', objective: 'Survive the bounty hunter ship ambush in space.', threat: 3,
    read: 'The Starling Falcon drops out of hyperspace too early. Asteroids tumble everywhere. A bounty hunter gunship emerges from behind a spinning rock. “Hand over the Kyber Key,” crackles a voice over the comms, “or become space dust.”',
    gm: ['Run three space rounds.', 'Each round, every role can act: Pilot, Gunner, Engineer, Navigator, or Creative Helper.', 'The heroes win by escaping, disabling the gunship, or tricking it into the asteroids.'],
    ask: ['Who takes which ship role?', 'Do you fight, hide, trick them, or run?', 'What dangerous asteroid stunt do you attempt?'],
    rolls: ['Pilot through asteroids: 4+ avoids Hull damage.', 'Gunner attack: 4+ damages gunship.', 'Engineer overcharge shields: 4+ blocks damage.', 'Navigator finds hyperspace lane: 5+ ends scene safely.'],
    success: 'The Falcon escapes. The Kyber Key points toward a rebel fleet rendezvous.', fail: 'The Falcon escapes with 1 Hull damage or reduced credits for repairs.', next: 'Go to Scene 11: Rebel Fleet Briefing.'
  },
  {
    act: 'Act 4', title: 'Scene 11 - Rebel Fleet Briefing', objective: 'Convince the rebel fleet to help attack Valkyros.', threat: 1,
    read: 'The heroes arrive beside a hidden rebel fleet tucked inside a nebula. Command ships glow through purple clouds. A rebel captain studies the Kyber Key and says, “If this is real, Malvek is closer to victory than we feared.”',
    gm: ['This is a roleplay scene.', 'Let the heroes make a case for help.', 'Successful arguments earn ships, gear, or allies for the finale.'],
    ask: ['Who speaks for the group?', 'What proof do you show?', 'What help do you request from the rebels?'],
    rolls: ['Persuade the captain: 4+ earns fleet support.', 'Present evidence: 4+ earns special gear.', 'Inspire pilots: 4+ earns an ally squadron.', 'Funny or heartfelt speech: award 1 Hero Token.'],
    success: 'The rebels agree to help. The attack plan begins.', fail: 'The rebels help cautiously, but the heroes must complete an extra objective first.', next: 'Go to Scene 12: Fleet Battle.'
  },
  {
    act: 'Act 4', title: 'Scene 12 - Fleet Battle Over Valkyros', objective: 'Break through the fortress blockade.', threat: 4,
    read: 'Valkyros appears below: a frozen moon wrapped in storms. Above it, Malvek’s blockade waits. Red lasers streak across space as rebel ships dive into battle. The Starling Falcon races toward the shield gate.',
    gm: ['Run this like a big movie sequence.', 'Each player gets one heroic ship action.', 'After four successful actions, the Falcon reaches the surface.'],
    ask: ['What role does your hero take in the battle?', 'Which ally ship do you save?', 'What impossible maneuver do you try?'],
    rolls: ['Destroy fighter: 4+ clears path.', 'Repair shield: 4+ avoids damage.', 'Rescue rebel ship: 5+ earns Hero Token.', 'Slip through shield gate: 5+ reaches the moon.'],
    success: 'The heroes crash-land or land dramatically near the ice fortress.', fail: 'They reach the moon, but the Falcon is damaged and cannot leave until repaired.', next: 'Go to Scene 13: Ice Fortress Infiltration.'
  },
  {
    act: 'Act 5', title: 'Scene 13 - Ice Fortress Infiltration', objective: 'Sneak into Valkyros Fortress and disable security.', threat: 3,
    read: 'Snow blasts across a black-metal fortress carved into the ice. Searchlights sweep the cliffs. Walkers patrol below. Somewhere inside, Lord Malvek prepares to unlock the Kyber Core.',
    gm: ['Offer three entry routes: vents, disguise, frontal distraction, or ice cave tunnel.', 'Let the group choose the plan.', 'Each route needs two successful actions.'],
    ask: ['Which entrance do you choose?', 'Who distracts the guards?', 'Who handles locks, vents, or disguises?'],
    rolls: ['Sneak past patrols: 4+.', 'Hack a door: 4+.', 'Disguise bluff: 4+.', 'Climb ice wall: 5+.', 'Create distraction: 4+ gives team Advantage.'],
    success: 'The heroes enter the fortress and find prisoner cells plus a shield control room.', fail: 'They enter, but alarms begin a countdown. Increase Threat by 1.', next: 'Go to Scene 14: Rescue or Sabotage.'
  },
  {
    act: 'Act 5', title: 'Scene 14 - Rescue or Sabotage', objective: 'Choose between rescuing prisoners, disabling shields, or sabotaging walkers.', threat: 3,
    read: 'Inside the fortress, three urgent paths appear on the security map: prisoners locked in the east wing, shield controls in the command tower, and battle walkers powering up in the hangar.',
    gm: ['Let the players choose one or attempt two if they split up.', 'Each objective grants a finale benefit.', 'Prisoners = allies. Shields = easier escape. Walkers = fewer enemies in final battle.'],
    ask: ['Which objective matters most?', 'Do you stay together or split up?', 'What risk are you willing to take?'],
    rolls: ['Rescue prisoners: 4+ opens cells, 6 gains an ally.', 'Disable shields: 4+ reduces finale threat.', 'Sabotage walkers: 5+ removes heavy enemies.', 'Split party: each group rolls with higher danger.'],
    success: 'The chosen objective succeeds and helps in the finale.', fail: 'It partly succeeds, but General Kraal arrives early.', next: 'Go to Scene 15: General Kraal.'
  },
  {
    act: 'Act 5', title: 'Scene 15 - General Kraal', objective: 'Defeat or outsmart the fortress commander.', threat: 4,
    read: 'A huge armored commander steps into the corridor, dragging a crackling shock hammer across the floor. “I am General Kraal,” he growls. “And your adventure ends here.”',
    gm: ['General Kraal has 6 Health.', 'He is powerful but slow.', 'The battlefield has pipes, ice patches, cargo lifts, and control panels.'],
    ask: ['Do you fight him directly or use the room against him?', 'Who draws his attention?', 'Who goes for the controls or weak spot?'],
    rolls: ['Attack: 4+ deals 1 damage.', 'Use environment: 4+ deals 1 damage or stuns him.', 'Dodge hammer: 4+ avoids 1 damage.', 'Team combo: if two players work together, roll with Advantage.'],
    success: 'Kraal falls, retreats, or is trapped under ice and machinery.', fail: 'Kraal is defeated, but not before damaging gear, injuring a hero, or warning Malvek.', next: 'Go to Scene 16: Descent to the Kyber Core.'
  },
  {
    act: 'Finale', title: 'Scene 16 - Descent to the Kyber Core', objective: 'Reach the ancient chamber before Malvek completes the ritual.', threat: 4,
    read: 'An elevator descends below the fortress into ancient stone. The walls glow with blue crystal veins. The Kyber Key floats from your hands and points toward a massive doorway. Beyond it, a deep voice says, “You are too late.”',
    gm: ['This is the calm before the final boss.', 'Let players heal, share plans, spend Hero Tokens, or give speeches.', 'Each hero may regain 1 Force Point or 1 Health if they describe a hopeful moment.'],
    ask: ['What does your hero say before the final battle?', 'Who do you promise to protect?', 'What is your plan for Malvek?'],
    rolls: ['Future Vision: 4+ reveals one finale hazard.', 'Repair/heal: 4+ restores 1 Health or gear use.', 'Encourage team: 4+ gives one Hero Token.', 'No roll needed for great speeches.'],
    success: 'The team enters ready and hopeful.', fail: 'Malvek begins with the first move, but the heroes still arrive.', next: 'Go to Scene 17: Lord Malvek.'
  },
  {
    act: 'Finale', title: 'Scene 17 - Lord Malvek and the Kyber Core', objective: 'Stop Lord Malvek and decide the fate of the Kyber Core.', threat: 5,
    read: 'The chamber is enormous. Floating platforms circle a brilliant Kyber Core the size of a starfighter. Lord Malvek stands before it, black cloak whipping in crystal wind. “The galaxy is broken,” he says. “With this power, I will remake it.” His red blade ignites.',
    gm: ['Lord Malvek has 8 Health.', 'Every round, trigger a dramatic event: platform moves, crystal burst, shadow clones, Force vision, falling stone, or droid reinforcements.', 'Malvek can be defeated by combat, redemption, destroying the ritual device, or protecting the Core long enough for it to reject him.'],
    ask: ['Do you attack Malvek, save the Core, protect allies, or try to redeem him?', 'What memory or lesson helps your hero resist the dark side?', 'Who takes the biggest risk?'],
    rolls: ['Attack Malvek: 5+ deals 1 damage, 6 deals 2.', 'Defend ally: 4+ blocks damage.', 'Disable ritual device: three total successes at 4+.', 'Redeem Malvek: needs heartfelt roleplay plus 5+.', 'Control Kyber energy: Force user spends 1 point and rolls 4+.'],
    success: 'Malvek is defeated, redeemed, or driven away. The Core stops shaking. Move to the ending.', fail: 'If rolls go badly, use sacrifice, rescue, or cliffhanger. The heroes can still save the day through one final choice.', next: 'Go to Scene 18: Ending and Celebration.'
  },
  {
    act: 'Ending', title: 'Scene 18 - Victory, Choice, and Celebration', objective: 'Close the story and let every hero describe their ending.', threat: 0,
    read: 'The Kyber Core glows gently now, no longer a weapon but a light. Across the galaxy, rebel ships cheer, freed prisoners embrace, and the stars seem a little brighter. The adventure is over, but legends are just beginning.',
    gm: ['Ask every player what their hero does after the victory.', 'Give titles, medals, new gear, or funny rewards.', 'End with a teaser for a sequel if the kids want more.'],
    ask: ['What does your hero do with the Kyber Core?', 'What reward does your hero receive?', 'What rumor hints at the next adventure?'],
    rolls: ['No rolls required. Let the players narrate victories.', 'Optional sequel hook roll: 1-2 Sith temple, 3-4 pirate treasure, 5 droid uprising, 6 Mandalorian tournament.'],
    success: 'The galaxy is saved. Every hero gets a final spotlight moment.', fail: 'There is no failure here unless the table wants a cliffhanger ending.', next: 'Start a new adventure, replay with different choices, or create a sequel campaign.'
  }
];

function setStatus(message, isError = false) {
  $('roomStatus').textContent = message;
  $('roomStatus').style.color = isError ? '#ff8aa0' : '#62e7ff';
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text || 'Invalid response' }; }
  if (!res.ok) throw new Error(data.message || data.error || `Request failed: ${res.status}`);
  return data;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function renderRoom(room) {
  currentRoom = room.code;
  localStorage.setItem('gol_room', currentRoom);
  $('activeRoom').textContent = room.code;
  $('objective').textContent = `${room.gameState.currentAct}: ${room.gameState.objective}`;
  $('sharedHealth').value = room.party.sharedHealth;
  $('forcePool').value = room.party.forcePool;
  $('heroTokens').value = room.party.heroTokens;
  $('credits').value = room.party.credits;
  $('currentAct').value = room.gameState.currentAct;
  $('currentObjective').value = room.gameState.objective;
  $('sceneNotes').value = room.gm.notes;
  $('threat').value = room.gm.threat;
  $('round').value = room.gm.round;
  const last = room.diceLog && room.diceLog[0];
  if (last) $('lastRoll').textContent = `${last.name}: ${last.roll} - ${last.result}`;
  $('missionLog').innerHTML = [...(room.missionLog || [])].reverse().map((entry) =>
    `<div class="log-entry"><strong>${escapeHtml(entry.who)}</strong>: ${escapeHtml(entry.text)}<br><small>${new Date(entry.at).toLocaleString()}</small></div>`
  ).join('');
}

async function refreshRoom(silent = true) {
  if (!currentRoom) return;
  try {
    const data = await requestJson(api.get(currentRoom));
    renderRoom(data.room);
    if (!silent) setStatus(`Connected to room ${data.room.code}.`);
  } catch (error) {
    if (!silent) setStatus(error.message, true);
  }
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => refreshRoom(true), 3000);
}

async function updateRoom(payload) {
  if (!currentRoom) throw new Error('Create or join a room first.');
  const data = await requestJson(api.update, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: currentRoom, ...payload })
  });
  renderRoom(data.room);
  return data.room;
}

function listItems(items) {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function renderScene(index) {
  currentSceneIndex = Math.max(0, Math.min(index, gmScenes.length - 1));
  localStorage.setItem('gol_scene_index', String(currentSceneIndex));
  const scene = gmScenes[currentSceneIndex];
  $('sceneSelect').value = String(currentSceneIndex);
  $('sceneCard').innerHTML = `
    <div class="scene-head">
      <div><p class="eyebrow">${escapeHtml(scene.act)}</p><h3>${escapeHtml(scene.title)}</h3></div>
      <div class="scene-progress">Scene ${currentSceneIndex + 1} of ${gmScenes.length}</div>
    </div>
    <div class="objective-box"><b>Objective:</b> ${escapeHtml(scene.objective)}</div>
    <div class="read-box"><h4>Read Aloud</h4><p>${escapeHtml(scene.read)}</p></div>
    <div class="scene-grid">
      <article><h4>GM Steps</h4>${listItems(scene.gm)}</article>
      <article><h4>Ask the Players</h4>${listItems(scene.ask)}</article>
      <article><h4>Suggested Rolls</h4>${listItems(scene.rolls)}</article>
      <article><h4>Outcomes</h4><p><b>Success:</b> ${escapeHtml(scene.success)}</p><p><b>Complication:</b> ${escapeHtml(scene.fail)}</p><p><b>Next:</b> ${escapeHtml(scene.next)}</p></article>
    </div>
  `;
  $('currentAct').value = `${scene.act} - ${scene.title.replace(/^Scene \d+ - /, '')}`;
  $('currentObjective').value = scene.objective;
  $('sceneNotes').value = `${scene.title}\n\nRead aloud: ${scene.read}\n\nObjective: ${scene.objective}\n\nNext: ${scene.next}`;
  $('threat').value = scene.threat;
}

function initSceneGuide() {
  const select = $('sceneSelect');
  gmScenes.forEach((scene, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${index + 1}. ${scene.act}: ${scene.title}`;
    select.appendChild(option);
  });
  select.addEventListener('change', () => renderScene(Number(select.value)));
  $('prevScene').addEventListener('click', () => renderScene(currentSceneIndex - 1));
  $('nextScene').addEventListener('click', () => renderScene(currentSceneIndex + 1));
  $('syncScene').addEventListener('click', async () => {
    try {
      const scene = gmScenes[currentSceneIndex];
      await updateRoom({
        action: 'gm',
        gm: { notes: $('sceneNotes').value, threat: Number($('threat').value), round: Number($('round').value) },
        gameState: { currentAct: `${scene.act} - ${scene.title}`, objective: scene.objective }
      });
      await updateRoom({ action: 'log', name: 'GM Guide', text: `New scene: ${scene.title}. Objective: ${scene.objective}` });
      setStatus('Guided scene synced to the room.');
    } catch (error) { setStatus(error.message, true); }
  });
  renderScene(currentSceneIndex);
}

$('createRoom').addEventListener('click', async () => {
  try {
    setStatus('Creating room...');
    const hostName = getTypedName() || 'Game Master';
    const data = await requestJson(api.create, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName })
    });
    setSession(hostName, 'Game Master');
    renderRoom(data.room);
    startPolling();
    setStatus(`Room ${data.room.code} created. Share this code with players. You are the Game Master.`);
  } catch (error) { setStatus(error.message, true); }
});

$('joinRoom').addEventListener('click', async () => {
  try {
    const code = $('roomCode').value.trim().toUpperCase();
    if (!code) return setStatus('Enter a room code first.', true);
    const joinName = getTypedName();
    if (!joinName || joinName === 'Game Master') return setStatus('Players should enter their own name before joining. The person who creates the room is the Game Master.', true);
    currentRoom = code;
    setSession(joinName, 'Player');
    await updateRoom({ action: 'join', id: playerId, name: joinName });
    startPolling();
    setStatus(`Joined room ${code} as ${joinName}.`);
  } catch (error) { setStatus(error.message, true); }
});

$('rollDie').addEventListener('click', async () => {
  try {
    await updateRoom({ action: 'roll', name: currentActorName(), role: sessionRole || 'Player', reason: $('rollReason').value.trim() || 'Action roll' });
    setStatus('Roll synced to the table.');
  } catch (error) { setStatus(error.message, true); }
});

$('addLog').addEventListener('click', async () => {
  try {
    const text = $('logText').value.trim();
    if (!text) return;
    await updateRoom({ action: 'log', name: currentActorName(), role: sessionRole || 'Player', text });
    $('logText').value = '';
  } catch (error) { setStatus(error.message, true); }
});

$('saveParty').addEventListener('click', async () => {
  try {
    await updateRoom({ action: 'party', party: {
      sharedHealth: Number($('sharedHealth').value), forcePool: Number($('forcePool').value), heroTokens: Number($('heroTokens').value), credits: Number($('credits').value)
    }});
    setStatus('Party stats synced.');
  } catch (error) { setStatus(error.message, true); }
});

$('saveGM').addEventListener('click', async () => {
  try {
    await updateRoom({ action: 'gm', gm: { notes: $('sceneNotes').value, threat: Number($('threat').value), round: Number($('round').value) }, gameState: { currentAct: $('currentAct').value, objective: $('currentObjective').value } });
    setStatus('GM board synced.');
  } catch (error) { setStatus(error.message, true); }
});

const speciesBonus = {
  Human: 'Reroll one failed roll per session.',
  Wookiee: '+1 Health and automatic success on big strength moments.',
  "Twi'lek": 'Advantage on persuasion and performance scenes.',
  Rodian: 'Automatic success tracking trails or bounty clues.',
  'Mon Calamari': 'Advantage during space combat or tactics.',
  Jawa: 'Repair or scavenge one useful gadget per session.',
  Droid: 'Immune to poison/exhaustion and can interface with computers.'
};
const classGear = {
  'Jedi Padawan': 'Training lightsaber, robes, comlink, 3 Force Points. Ability: Force Push.',
  Smuggler: 'Blaster pistol, hidden credits, lucky charm. Ability: Lucky Escape reroll.',
  'Droid Specialist': 'Shock tool, repair kit, translator chip. Ability: Scan Everything.',
  'Bounty Hunter': 'Blaster rifle, jetpack, grapple launcher. Ability: Target Lock.',
  'Rebel Hero': 'Blaster, rebel badge, comlink. Ability: Rally Team.',
  Engineer: 'Tool belt, repair drone, scanner. Ability: Quick Repair.',
  Scout: 'Survival cloak, macrobinoculars, vibroknife. Ability: Stealth Expert.'
};
$('buildHero').addEventListener('click', () => {
  const name = $('heroName').value.trim() || 'Unnamed Hero';
  const species = $('species').value;
  const klass = $('heroClass').value;
  $('heroSheet').innerHTML = `<h3>${escapeHtml(name)}</h3><p><b>Species:</b> ${escapeHtml(species)}</p><p><b>Class:</b> ${escapeHtml(klass)}</p><p><b>Health:</b> ❤️ ❤️ ❤️ ❤️ ❤️</p><p><b>Species Bonus:</b> ${escapeHtml(speciesBonus[species])}</p><p><b>Gear & Ability:</b> ${escapeHtml(classGear[klass])}</p><p><b>Hero Token Rule:</b> Spend 1 token to reroll, avoid damage, or add a cinematic detail.</p>`;
});

initSceneGuide();
if (currentRoom) {
  $('roomCode').value = currentRoom;
  refreshRoom(false);
  startPolling();
}
