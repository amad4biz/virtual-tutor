import pool from '../config/mysql.js';
import { PASSED_SCORE_SQL } from '../utils/quizScoring.js';

export const SHOP_CATALOG = [
  // ===========================================================================
  // 1. Cars & Rides (category: 'vehicle') — 17 items (20 ⭐ to 300 ⭐)
  // ===========================================================================
  {
    itemKey: 'vehicle_skateboard',
    category: 'vehicle',
    rarity: 'starter',
    name: 'Street Pro Skateboard',
    emoji: '🛹',
    description: 'Kickflip and ollie your way through math and reading!',
    costStars: 20,
    sfxType: 'bounce',
    actionLabel: '🛹 Do a Kickflip!',
  },
  {
    itemKey: 'vehicle_gokart',
    category: 'vehicle',
    rarity: 'starter',
    name: 'Turbo Go-Kart',
    emoji: '🏎️',
    description: 'Zippy track racer with twin red racing stripes.',
    costStars: 25,
    sfxType: 'vroom',
    actionLabel: '🏁 Rev Engine!',
  },
  {
    itemKey: 'vehicle_dirtbike',
    category: 'vehicle',
    rarity: 'starter',
    name: 'Mountain Dirt Bike',
    emoji: '🚵',
    description: 'Off-road trail jumper built for fearless adventure.',
    costStars: 30,
    sfxType: 'vroom',
    actionLabel: '⛰️ Trail Jump!',
  },
  {
    itemKey: 'vehicle_firetruck',
    category: 'vehicle',
    rarity: 'cool',
    name: 'City Rescue Fire Engine',
    emoji: '🚒',
    description: 'Flashing sirens and ladder ready to rescue tricky fractions!',
    costStars: 35,
    sfxType: 'siren',
    actionLabel: '🚨 Sound Siren!',
  },
  {
    itemKey: 'vehicle_police',
    category: 'vehicle',
    rarity: 'cool',
    name: 'Police Interceptor Cruiser',
    emoji: '🚓',
    description: 'High-speed patrol cruiser with blazing rooftop lightbar.',
    costStars: 35,
    sfxType: 'siren',
    actionLabel: '🚨 Patrol Lights!',
  },
  {
    itemKey: 'vehicle_partybus',
    category: 'vehicle',
    rarity: 'cool',
    name: 'Super Star Tour Bus',
    emoji: '🚌',
    description: 'Bring all your friends and pets along on a learning road trip!',
    costStars: 40,
    sfxType: 'vroom',
    actionLabel: '🎺 Honk Horn!',
  },
  {
    itemKey: 'vehicle_excavator',
    category: 'vehicle',
    rarity: 'cool',
    name: 'Mega Digger Excavator',
    emoji: '🚜',
    description: 'Heavy-duty construction rig that scoops up huge numbers!',
    costStars: 45,
    sfxType: 'vroom',
    actionLabel: '🏗️ Power Scoop!',
  },
  {
    itemKey: 'vehicle_monster_truck',
    category: 'vehicle',
    rarity: 'cool',
    name: 'Monster Crusher Truck',
    emoji: '🛻',
    description: 'Giant mega-tires that bounce right over any obstacle!',
    costStars: 55,
    sfxType: 'vroom',
    actionLabel: '💥 Monster Bounce!',
  },
  {
    itemKey: 'vehicle_sportscar',
    category: 'vehicle',
    rarity: 'cool',
    name: 'Neon Rally Sports Car',
    emoji: '🚗',
    description: 'Sleek turbo coupe with glowing neon underlights.',
    costStars: 60,
    sfxType: 'vroom',
    actionLabel: '💨 Turbo Drift!',
  },
  {
    itemKey: 'vehicle_helicopter',
    category: 'vehicle',
    rarity: 'epic',
    name: 'Sky Rescue Chopper',
    emoji: '🚁',
    description: 'Twin-rotor helicopter hovering high above your garage!',
    costStars: 70,
    sfxType: 'rocket',
    actionLabel: '🚁 Spin Rotors!',
  },
  {
    itemKey: 'vehicle_bullet_train',
    category: 'vehicle',
    rarity: 'epic',
    name: 'Magnetic Bullet Train',
    emoji: '🚄',
    description: '200-mph express speed train gliding on magnetic rails!',
    costStars: 80,
    sfxType: 'vroom',
    actionLabel: '⚡ Express Zoom!',
  },
  {
    itemKey: 'vehicle_submarine',
    category: 'vehicle',
    rarity: 'epic',
    name: 'Deep-Sea Mini Sub',
    emoji: '🛥️',
    description: 'Dive through glowing coral reefs to discover sunken treasure.',
    costStars: 90,
    sfxType: 'arcade',
    actionLabel: '🌊 Sonar Ping!',
  },
  {
    itemKey: 'vehicle_jet',
    category: 'vehicle',
    rarity: 'epic',
    name: 'Supersonic Sky Jet',
    emoji: '✈️',
    description: 'Break the sound barrier after conquering your Daily Quests!',
    costStars: 105,
    sfxType: 'rocket',
    actionLabel: '💨 Sonic Boom!',
  },
  {
    itemKey: 'vehicle_mars_rover',
    category: 'vehicle',
    rarity: 'legendary',
    name: 'Mars Cosmic Rover',
    emoji: '🛸',
    description: 'Six-wheel red-planet rover with solar wings and laser scanner.',
    costStars: 135,
    sfxType: 'arcade',
    actionLabel: '🪐 Scan Planet!',
  },
  {
    itemKey: 'vehicle_rocket',
    category: 'vehicle',
    rarity: 'legendary',
    name: 'Galaxy Starlight Rocket',
    emoji: '🚀',
    description: 'Blast off into deep space with twin super-booster flames!',
    costStars: 175,
    sfxType: 'rocket',
    actionLabel: '🚀 Blast Off!',
  },
  {
    itemKey: 'vehicle_golden_hypercar',
    category: 'vehicle',
    rarity: 'legendary',
    name: '24K Golden Hypercar',
    emoji: '🏎️',
    description: 'Gleaming championship gold supercar built for elite scholars!',
    costStars: 240,
    sfxType: 'vroom',
    actionLabel: '✨ Nitro Boost!',
  },
  {
    itemKey: 'vehicle_f1_lightning',
    category: 'vehicle',
    rarity: 'legendary',
    name: 'Lightning Formula-1 Champion',
    emoji: '⚡',
    description: 'Ultimate World-Champion Grand Prix race car with lightning aero wings!',
    costStars: 300,
    sfxType: 'rocket',
    actionLabel: '🏆 Grand Prix Lap!',
  },

  // ===========================================================================
  // 2. Toys & Fun Gadgets (category: 'toy') — 18 items (15 ⭐ to 260 ⭐)
  // ===========================================================================
  {
    itemKey: 'toy_yoyo',
    category: 'toy',
    rarity: 'starter',
    name: 'Pro Trick Yo-Yo',
    emoji: '🪀',
    description: 'Spin "Walk the Dog" and glowing "Around the World" tricks!',
    costStars: 15,
    sfxType: 'bounce',
    actionLabel: '🪀 Spin Trick!',
  },
  {
    itemKey: 'toy_soccer',
    category: 'toy',
    rarity: 'starter',
    name: 'World Cup Soccer Ball',
    emoji: '⚽',
    description: 'Curve an unstoppable top-corner championship goal!',
    costStars: 20,
    sfxType: 'bounce',
    actionLabel: '⚽ Score Goal!',
  },
  {
    itemKey: 'toy_basketball',
    category: 'toy',
    rarity: 'starter',
    name: 'Slam-Dunk Basketball',
    emoji: '🏀',
    description: 'Swish nothing-but-net buzzer beaters from half court!',
    costStars: 20,
    sfxType: 'bounce',
    actionLabel: '🏀 Slam Dunk!',
  },
  {
    itemKey: 'toy_baseball',
    category: 'toy',
    rarity: 'starter',
    name: 'Home-Run Slugger Set',
    emoji: '⚾',
    description: 'Crack a stadium grand-slam right over the bleachers!',
    costStars: 25,
    sfxType: 'bounce',
    actionLabel: '⚾ Home Run!',
  },
  {
    itemKey: 'toy_boomerang',
    category: 'toy',
    rarity: 'starter',
    name: 'Aero Sky Boomerang',
    emoji: '🪃',
    description: 'Toss it across the sky and watch it loop right back to your hand!',
    costStars: 25,
    sfxType: 'rocket',
    actionLabel: '🪃 Sky Toss!',
  },
  {
    itemKey: 'toy_teddy',
    category: 'toy',
    rarity: 'starter',
    name: 'Giant Cuddle Teddy Bear',
    emoji: '🧸',
    description: 'Super-soft reading buddy who cheers for every story you finish.',
    costStars: 30,
    sfxType: 'pet',
    actionLabel: '🧸 Bear Hug!',
  },
  {
    itemKey: 'toy_brick_castle',
    category: 'toy',
    rarity: 'cool',
    name: 'Master Brick Castle Set',
    emoji: '🧱',
    description: '500 colorful snap-bricks with towers, drawbridge, and secret trapdoor!',
    costStars: 35,
    sfxType: 'arcade',
    actionLabel: '🧱 Snap Bricks!',
  },
  {
    itemKey: 'toy_science_kit',
    category: 'toy',
    rarity: 'cool',
    name: 'Fizzy Volcano Science Lab',
    emoji: '🧪',
    description: 'Mix bubbling rainbow potions and harmless foaming volcanoes!',
    costStars: 40,
    sfxType: 'sparkle',
    actionLabel: '🧪 Bubble Reaction!',
  },
  {
    itemKey: 'toy_treasure_chest',
    category: 'toy',
    rarity: 'cool',
    name: 'Pirate Mystery Treasure Chest',
    emoji: '🧰',
    description: 'Unlock the golden padlock to reveal shimmering rubies and coins!',
    costStars: 45,
    sfxType: 'sparkle',
    actionLabel: '💎 Open Treasure!',
  },
  {
    itemKey: 'toy_spy_glasses',
    category: 'toy',
    rarity: 'cool',
    name: 'Secret Agent Night Binoculars',
    emoji: '🔭',
    description: 'Zoom in on hidden story clues and faraway constellations!',
    costStars: 50,
    sfxType: 'arcade',
    actionLabel: '🔭 Night Zoom!',
  },
  {
    itemKey: 'toy_guitar',
    category: 'toy',
    rarity: 'cool',
    name: 'Electric Rock Star Guitar',
    emoji: '🎸',
    description: 'Shred an awesome victory power-chord after every quiz!',
    costStars: 55,
    sfxType: 'guitar',
    actionLabel: '🎸 Power Chord!',
  },
  {
    itemKey: 'toy_laser_target',
    category: 'toy',
    rarity: 'cool',
    name: 'Foam-Dart Bullseye Arena',
    emoji: '🎯',
    description: 'Hit the glowing center target for 1,000 bonus arcade points!',
    costStars: 60,
    sfxType: 'arcade',
    actionLabel: '🎯 Bullseye Shot!',
  },
  {
    itemKey: 'toy_drone',
    category: 'toy',
    rarity: 'epic',
    name: 'RC Stunt Quadcopter Drone',
    emoji: '🕹️',
    description: 'Pilot 360-degree mid-air flips with glowing propeller rings!',
    costStars: 75,
    sfxType: 'rocket',
    actionLabel: '🕹️ 360° Flip!',
  },
  {
    itemKey: 'toy_mech_robot',
    category: 'toy',
    rarity: 'epic',
    name: 'Talking Battle Mech Robot',
    emoji: '🤖',
    description: 'Programmable robo-guardian with LED eyes and dance mode!',
    costStars: 90,
    sfxType: 'arcade',
    actionLabel: '🤖 Robo Dance!',
  },
  {
    itemKey: 'toy_arcade_cabinet',
    category: 'toy',
    rarity: 'epic',
    name: 'Retro Coin-Op Arcade Machine',
    emoji: '👾',
    description: 'Full-size neon pixel-art arcade cabinet right in your showroom!',
    costStars: 110,
    sfxType: 'arcade',
    actionLabel: '👾 High Score!',
  },
  {
    itemKey: 'toy_robo_trex',
    category: 'toy',
    rarity: 'legendary',
    name: 'Cyber Robo-T-Rex',
    emoji: '🦖',
    description: 'Stomping chrome mechanical dinosaur with friendly mega-roar!',
    costStars: 145,
    sfxType: 'roar',
    actionLabel: '🦖 Mega Roar!',
  },
  {
    itemKey: 'toy_planetarium',
    category: 'toy',
    rarity: 'legendary',
    name: '3D Hologram Galaxy Projector',
    emoji: '🔮',
    description: 'Fills your entire showroom with swirling 3D nebulae and shooting stars!',
    costStars: 185,
    sfxType: 'sparkle',
    actionLabel: '🌌 Project Galaxy!',
  },
  {
    itemKey: 'toy_coaster_set',
    category: 'toy',
    rarity: 'legendary',
    name: 'Mega Loop Roller-Coaster Kit',
    emoji: '🎢',
    description: 'Motorized glowing marble-and-coaster track with triple loop-the-loops!',
    costStars: 260,
    sfxType: 'arcade',
    actionLabel: '🎢 Launch Coaster!',
  },

  // ===========================================================================
  // 3. Sidekick Pets (category: 'pet') — 11 items (25 ⭐ to 320 ⭐)
  // ===========================================================================
  {
    itemKey: 'pet_puppy',
    category: 'pet',
    rarity: 'starter',
    name: 'Golden Retriever Puppy',
    emoji: '🐶',
    description: 'Wags his tail non-stop whenever you solve a math problem!',
    costStars: 25,
    sfxType: 'pet',
    actionLabel: '🐶 Belly Rub!',
  },
  {
    itemKey: 'pet_kitten',
    category: 'pet',
    rarity: 'starter',
    name: 'Playful Tiger Kitten',
    emoji: '🐱',
    description: 'Purrs happily beside your storybook while you read aloud.',
    costStars: 25,
    sfxType: 'pet',
    actionLabel: '🐱 Happy Purr!',
  },
  {
    itemKey: 'pet_bunny',
    category: 'pet',
    rarity: 'starter',
    name: 'Hoppy Cottontail Bunny',
    emoji: '🐰',
    description: 'Does joyful double-hops every time your daily streak grows!',
    costStars: 30,
    sfxType: 'bounce',
    actionLabel: '🐰 Super Hop!',
  },
  {
    itemKey: 'pet_panda',
    category: 'pet',
    rarity: 'cool',
    name: 'Bamboo Baby Panda',
    emoji: '🐼',
    description: 'Tumbles and munches crunchy bamboo snacks in your showroom.',
    costStars: 45,
    sfxType: 'pet',
    actionLabel: '🐼 Panda Roll!',
  },
  {
    itemKey: 'pet_dolphin',
    category: 'pet',
    rarity: 'cool',
    name: 'Ocean Flipper Dolphin',
    emoji: '🐬',
    description: 'Leaps through sparkling waves with cheerful clicks and flips!',
    costStars: 55,
    sfxType: 'sparkle',
    actionLabel: '🐬 Wave Flip!',
  },
  {
    itemKey: 'pet_cheetah',
    category: 'pet',
    rarity: 'epic',
    name: 'Turbo Sprinter Cheetah',
    emoji: '🐆',
    description: 'Fastest math sidekick on Earth—loves speed-fluency quests!',
    costStars: 65,
    sfxType: 'vroom',
    actionLabel: '🐆 Super Dash!',
  },
  {
    itemKey: 'pet_falcon',
    category: 'pet',
    rarity: 'epic',
    name: 'Sky Hunter Falcon',
    emoji: '🦅',
    description: 'Soars high above with eagle-eyed focus on tough word problems.',
    costStars: 75,
    sfxType: 'rocket',
    actionLabel: '🦅 Sky Swoop!',
  },
  {
    itemKey: 'pet_lion_cub',
    category: 'pet',
    rarity: 'epic',
    name: 'Brave Golden Lion Cub',
    emoji: '🦁',
    description: 'Courageous little king of the jungle with a proud mini-roar!',
    costStars: 90,
    sfxType: 'roar',
    actionLabel: '🦁 Cub Roar!',
  },
  {
    itemKey: 'pet_phoenix',
    category: 'pet',
    rarity: 'legendary',
    name: 'Blazing Mythic Phoenix',
    emoji: '🐦‍🔥',
    description: 'Shimmers with warm golden feathers that light up your whole stage!',
    costStars: 140,
    sfxType: 'sparkle',
    actionLabel: '🔥 Golden Flare!',
  },
  {
    itemKey: 'pet_star_dragon',
    category: 'pet',
    rarity: 'legendary',
    name: 'Starlight Baby Dragon',
    emoji: '🐲',
    description: 'Friendly emerald sky-dragon who breathes harmless rainbow sparkles!',
    costStars: 195,
    sfxType: 'roar',
    actionLabel: '✨ Sparkle Breath!',
  },
  {
    itemKey: 'pet_golden_mecha_dragon',
    category: 'pet',
    rarity: 'legendary',
    name: 'Golden Mecha-Dragon',
    emoji: '🐉',
    description: 'Ultra-rare cybernetic gold dragon guardian for master scholars!',
    costStars: 320,
    sfxType: 'roar',
    actionLabel: '⚡ Cyber Roar!',
  },

  // ===========================================================================
  // 4. Tutor Balal Outfits (category: 'owl_accessory') — 12 SVG items
  // ===========================================================================
  {
    itemKey: 'classic_cap',
    category: 'owl_accessory',
    rarity: 'starter',
    name: 'Professor Cap',
    emoji: '🎓',
    description: 'Tutor Balal’s classic scholarly graduation cap.',
    costStars: 0,
  },
  {
    itemKey: 'wizard_hat',
    category: 'owl_accessory',
    rarity: 'starter',
    name: 'Starlight Wizard Hat',
    emoji: '🧙',
    description: 'A starry midnight-blue wizard hat for magical math power!',
    costStars: 15,
  },
  {
    itemKey: 'star_shades',
    category: 'owl_accessory',
    rarity: 'starter',
    name: 'Cool Star Shades',
    emoji: '🕶️',
    description: 'Sunny golden star sunglasses for bright thinkers.',
    costStars: 20,
  },
  {
    itemKey: 'astronaut_helmet',
    category: 'owl_accessory',
    rarity: 'starter',
    name: 'Space Explorer Visor',
    emoji: '👩‍🚀',
    description: 'Blast off into galaxy-sized fractions and stories!',
    costStars: 25,
  },
  {
    itemKey: 'super_cape',
    category: 'owl_accessory',
    rarity: 'starter',
    name: 'Super Tutor Cape',
    emoji: '🦸',
    description: 'A heroic crimson cape for unstoppable learners!',
    costStars: 30,
  },
  {
    itemKey: 'golden_crown',
    category: 'owl_accessory',
    rarity: 'cool',
    name: 'Royal Golden Crown',
    emoji: '👑',
    description: 'A sparkling golden crown for true Owl Scholars.',
    costStars: 35,
  },
  {
    itemKey: 'firefighter_helmet',
    category: 'owl_accessory',
    rarity: 'cool',
    name: 'Fire Chief Rescue Helmet',
    emoji: '⛑️',
    description: 'Bright red chief helmet with golden badge shield!',
    costStars: 40,
  },
  {
    itemKey: 'pirate_hat',
    category: 'owl_accessory',
    rarity: 'cool',
    name: 'Pirate Captain Tricorne',
    emoji: '🏴‍☠️',
    description: 'Swashbuckling captain hat with a golden compass crest!',
    costStars: 45,
  },
  {
    itemKey: 'ninja_band',
    category: 'owl_accessory',
    rarity: 'cool',
    name: 'Stealth Math Ninja Band',
    emoji: '🥷',
    description: 'Midnight ninja headband with silver star plate and ribbons!',
    costStars: 55,
  },
  {
    itemKey: 'lab_goggles',
    category: 'owl_accessory',
    rarity: 'epic',
    name: 'Inventor Glow Goggles',
    emoji: '🥽',
    description: 'High-tech emerald lab goggles for genius experiments!',
    costStars: 65,
  },
  {
    itemKey: 'rocket_jetpack',
    category: 'owl_accessory',
    rarity: 'epic',
    name: 'Twin-Thruster Jetpack',
    emoji: '🚀',
    description: 'Silver rocket thrusters with glowing booster flames on Tutor Balal!',
    costStars: 95,
  },
  {
    itemKey: 'diamond_champion',
    category: 'owl_accessory',
    rarity: 'legendary',
    name: 'Diamond Champion Regalia',
    emoji: '💎',
    description: 'Royal galaxy cape and floating diamond halo for legendary learners!',
    costStars: 150,
  },

  // ===========================================================================
  // 5. Bonus Learner Avatars (category: 'avatar') — 10 items
  // ===========================================================================
  {
    itemKey: 'avatar_dragon',
    category: 'avatar',
    rarity: 'starter',
    name: 'Friendly Dragon Avatar',
    emoji: '🐉',
    description: 'Switch your learner badge to a cheerful green dragon.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_butterfly',
    category: 'avatar',
    rarity: 'starter',
    name: 'Blue Butterfly Avatar',
    emoji: '🦋',
    description: 'Switch your learner badge to a bright fluttering butterfly.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_dino',
    category: 'avatar',
    rarity: 'starter',
    name: 'Curious T-Rex Avatar',
    emoji: '🦖',
    description: 'Switch your learner badge to a math-loving dinosaur.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_octopus',
    category: 'avatar',
    rarity: 'starter',
    name: 'Clever Octopus Avatar',
    emoji: '🐙',
    description: 'Eight arms for counting, reading, and high-fives!',
    costStars: 15,
  },
  {
    itemKey: 'avatar_lion',
    category: 'avatar',
    rarity: 'starter',
    name: 'Brave Lion Avatar',
    emoji: '🦁',
    description: 'Lead the pride with fearless problem-solving courage!',
    costStars: 25,
  },
  {
    itemKey: 'avatar_unicorn',
    category: 'avatar',
    rarity: 'starter',
    name: 'Rainbow Unicorn Avatar',
    emoji: '🦄',
    description: 'Magical sparkle power for creative storytellers!',
    costStars: 30,
  },
  {
    itemKey: 'avatar_shark',
    category: 'avatar',
    rarity: 'cool',
    name: 'Ocean Great-White Avatar',
    emoji: '🦈',
    description: 'Chomp through tough multiplication and spelling lists!',
    costStars: 35,
  },
  {
    itemKey: 'avatar_robot',
    category: 'avatar',
    rarity: 'cool',
    name: 'Cyber Bot Avatar',
    emoji: '🤖',
    description: 'Super-computer brain power on your learner profile chip!',
    costStars: 45,
  },
  {
    itemKey: 'avatar_racer',
    category: 'avatar',
    rarity: 'cool',
    name: 'Pro Race Driver Avatar',
    emoji: '🏎️',
    description: 'Show off your speedway racing spirit everywhere you learn!',
    costStars: 55,
  },
  {
    itemKey: 'avatar_astronaut',
    category: 'avatar',
    rarity: 'epic',
    name: 'Galaxy Commander Avatar',
    emoji: '🧑‍🚀',
    description: 'Official space-mission commander badge for star explorers!',
    costStars: 75,
  },

  // ===========================================================================
  // 6. Garage & Showroom Backdrop Themes (category: 'theme') — 7 items
  // ===========================================================================
  {
    itemKey: 'theme_study_loft',
    category: 'theme',
    rarity: 'starter',
    name: 'Sunny Study Loft',
    emoji: '🏡',
    description: 'Warm golden sunbeams in Tutor Balal’s cozy tree-top studio.',
    costStars: 0,
  },
  {
    itemKey: 'theme_racetrack',
    category: 'theme',
    rarity: 'cool',
    name: 'Championship Pit-Lane Track',
    emoji: '🏁',
    description: 'Checkered racing curbs and stadium lights for your car collection!',
    costStars: 35,
  },
  {
    itemKey: 'theme_arcade',
    category: 'theme',
    rarity: 'cool',
    name: 'Neon Cyber Toy Arcade',
    emoji: '🕹️',
    description: 'Glowing magenta-and-cyan arcade lights for toys and robots!',
    costStars: 50,
  },
  {
    itemKey: 'theme_jungle',
    category: 'theme',
    rarity: 'epic',
    name: 'Emerald Jungle Treehouse',
    emoji: '🌴',
    description: 'Lush rainforest canopy for wild pets and off-road adventures!',
    costStars: 65,
  },
  {
    itemKey: 'theme_ocean',
    category: 'theme',
    rarity: 'epic',
    name: 'Deep-Sea Coral Dome',
    emoji: '🌊',
    description: 'Shimmering underwater glass dome surrounded by coral reefs!',
    costStars: 85,
  },
  {
    itemKey: 'theme_moonbase',
    category: 'theme',
    rarity: 'legendary',
    name: 'Lunar Crater Space Garage',
    emoji: '🌕',
    description: 'Park your rockets and rovers on the Moon overlooking Earth!',
    costStars: 135,
  },
  {
    itemKey: 'theme_space_station',
    category: 'theme',
    rarity: 'legendary',
    name: 'Orbital Star-Cruiser Bridge',
    emoji: '🛸',
    description: 'Command deck looking out across swirling golden galaxies!',
    costStars: 200,
  },
];

export const SHOP_ITEM_BY_KEY = new Map(SHOP_CATALOG.map((item) => [item.itemKey, item]));

export const BADGE_CATALOG = [
  {
    badgeKey: 'first_spark',
    title: 'First Spark',
    iconEmoji: '✨',
    description: 'Earned your first stars with Tutor Balal!',
    goalHint: 'Complete any math problem, reading check, or daily quest.',
  },
  {
    badgeKey: 'math_explorer',
    title: 'Math Explorer',
    iconEmoji: '🧮',
    description: 'Solved your first Twin Problem step-by-step!',
    goalHint: 'Complete 1 Math Helper Twin Problem.',
  },
  {
    badgeKey: 'bookworm',
    title: 'Super Bookworm',
    iconEmoji: '📚',
    description: 'Read aloud and checked your reading fluency!',
    goalHint: 'Complete 1 Read-Aloud session in Reading Coach.',
  },
  {
    badgeKey: 'story_detective',
    title: 'Story Detective',
    iconEmoji: '🕵️',
    description: 'Answered story comprehension questions like a pro!',
    goalHint: 'Complete a Story Quiz in Reading Coach.',
  },
  {
    badgeKey: 'quest_champion',
    title: 'Quest Champion',
    iconEmoji: '⚡',
    description: 'Finished a Daily 5-Minute Skill Quest!',
    goalHint: 'Finish a Math Fluency or Spelling Bee quest.',
  },
  {
    badgeKey: 'spelling_star',
    title: 'Spelling Bee Star',
    iconEmoji: '🐝',
    description: 'Spelled at least 4 out of 5 words right in a Spelling Bee!',
    goalHint: 'Score 4/5 or higher in Audio Spelling Bee.',
  },
  {
    badgeKey: 'streak_3',
    title: '3-Day Streak',
    iconEmoji: '🔥',
    description: 'Practiced 3 days in a row — awesome habit!',
    goalHint: 'Reach a 3-day learning streak.',
  },
  {
    badgeKey: 'streak_5',
    title: '5-Day Streak Hero',
    iconEmoji: '🏆',
    description: 'Practiced 5 days in a row — unstoppable!',
    goalHint: 'Reach a 5-day learning streak.',
  },
  {
    badgeKey: 'penny_saver',
    title: 'Penny Saver',
    iconEmoji: '🐷',
    description: 'Completed your first Money Smarts personal finance lesson!',
    goalHint: 'Finish 1 lesson in the Money track.',
  },
  {
    badgeKey: 'money_whiz',
    title: 'Money Whiz',
    iconEmoji: '💰',
    description: 'Completed 3 Money Smarts lessons like a young financial pro!',
    goalHint: 'Finish 3 lessons in the Money track.',
  },
  {
    badgeKey: 'pro_driver',
    title: 'Speedway Garage Owner',
    iconEmoji: '🏎️',
    description: 'Parked 3 awesome vehicles in your Dream Garage!',
    goalHint: 'Unlock 3 Cars & Rides in the Star Shop.',
  },
  {
    badgeKey: 'toy_collector',
    title: 'Toy Box Master',
    iconEmoji: '🧸',
    description: 'Collected 3 fun toys and gadgets in the Star Shop!',
    goalHint: 'Unlock 3 Toys & Gadgets in the Star Shop.',
  },
  {
    badgeKey: 'super_collector',
    title: 'Grand Star Collector',
    iconEmoji: '👑',
    description: 'Unlocked 15 awesome items across the Star Shop!',
    goalHint: 'Unlock 15 total rewards in the Star Shop.',
  },
  {
    badgeKey: 'legendary_saver',
    title: 'Legendary Goal Saver',
    iconEmoji: '💎',
    description: 'Saved up your stars patiently to unlock a Legendary reward!',
    goalHint: 'Save up for and unlock any Legendary item in the Star Shop.',
  },
];

let schemaCheckedPromise = null;

/**
 * Ensures multi-slot Showroom columns on `students` and VARCHAR(40) `category` on
 * `student_unlocked_items` exist even if the server started without running initDb.js first.
 */
export function ensureRewardsMultiSlotSchema() {
  if (schemaCheckedPromise) return schemaCheckedPromise;
  schemaCheckedPromise = (async () => {
    try {
      const [cols] = await pool.query('SHOW COLUMNS FROM students');
      const existing = new Set(cols.map((c) => c.Field));
      if (!existing.has('equipped_vehicle')) {
        await pool.query(
          'ALTER TABLE students ADD COLUMN equipped_vehicle VARCHAR(64) NULL DEFAULT NULL AFTER equipped_owl_item'
        );
      }
      if (!existing.has('equipped_toy')) {
        await pool.query(
          'ALTER TABLE students ADD COLUMN equipped_toy VARCHAR(64) NULL DEFAULT NULL AFTER equipped_vehicle'
        );
      }
      if (!existing.has('equipped_pet')) {
        await pool.query(
          'ALTER TABLE students ADD COLUMN equipped_pet VARCHAR(64) NULL DEFAULT NULL AFTER equipped_toy'
        );
      }
      if (!existing.has('equipped_theme')) {
        await pool.query(
          "ALTER TABLE students ADD COLUMN equipped_theme VARCHAR(64) NOT NULL DEFAULT 'theme_study_loft' AFTER equipped_pet"
        );
      }

      const [unlockCols] = await pool.query("SHOW COLUMNS FROM student_unlocked_items LIKE 'category'");
      if (unlockCols.length > 0 && String(unlockCols[0].Type || '').toLowerCase().startsWith('enum')) {
        await pool.query(
          'ALTER TABLE student_unlocked_items MODIFY COLUMN category VARCHAR(40) NOT NULL'
        );
      }
    } catch {
      // Non-fatal if DB isn't reachable during isolated unit tests
    }
  })();
  return schemaCheckedPromise;
}

export function mapStudentRow(row) {
  const equippedVehicle = row.equipped_vehicle || null;
  const equippedToy = row.equipped_toy || null;
  const equippedPet = row.equipped_pet || null;
  const equippedTheme = row.equipped_theme || 'theme_study_loft';

  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    gradeLevel: row.grade_level,
    classroomGroup: row.classroom_group || null,
    avatarEmoji: row.avatar_emoji,
    avatarColor: row.avatar_color,
    starsTotal: Number(row.stars_total || 0),
    starsBalance: Number(row.stars_balance ?? row.stars_total ?? 0),
    equippedOwlItem: row.equipped_owl_item || 'classic_cap',
    equippedVehicle,
    equippedToy,
    equippedPet,
    equippedTheme,
    equippedVehicleEmoji: equippedVehicle ? SHOP_ITEM_BY_KEY.get(equippedVehicle)?.emoji || null : null,
    equippedToyEmoji: equippedToy ? SHOP_ITEM_BY_KEY.get(equippedToy)?.emoji || null : null,
    equippedPetEmoji: equippedPet ? SHOP_ITEM_BY_KEY.get(equippedPet)?.emoji || null : null,
    readingCheckMode: ['manual', 'auto_on_stop', 'hands_free'].includes(row.reading_check_mode)
      ? row.reading_check_mode
      : 'auto_on_stop',
    currentStreakDays: Number(row.current_streak_days || 0),
    lastActiveDate: row.last_active_date,
    createdAt: row.created_at,
  };
}

export function isShopItemEquipped(student, item) {
  switch (item.category) {
    case 'owl_accessory':
      return student.equippedOwlItem === item.itemKey;
    case 'avatar':
      return student.avatarEmoji === item.emoji;
    case 'vehicle':
      return student.equippedVehicle === item.itemKey;
    case 'toy':
      return student.equippedToy === item.itemKey;
    case 'pet':
      return student.equippedPet === item.itemKey;
    case 'theme':
      return (student.equippedTheme || 'theme_study_loft') === item.itemKey;
    default:
      return false;
  }
}

/**
 * Atomically awards stars (to both lifetime stars_total and spendable stars_balance),
 * updates the child's daily streak, and auto-unlocks any newly earned achievement badges.
 */
export async function awardStarsAndCheckBadges(studentId, starsToAdd = 0, extraBadgeKeys = []) {
  await ensureRewardsMultiSlotSchema();
  const safeStars = Math.max(0, Math.round(Number(starsToAdd || 0)));

  if (safeStars > 0) {
    await pool.query(
      `UPDATE students
       SET stars_total = stars_total + ?,
           stars_balance = stars_balance + ?,
           current_streak_days = CASE
             WHEN last_active_date = CURDATE() THEN GREATEST(current_streak_days, 1)
             WHEN last_active_date = CURDATE() - INTERVAL 1 DAY THEN current_streak_days + 1
             ELSE 1
           END,
           last_active_date = CURDATE()
       WHERE id = ?`,
      [safeStars, safeStars, studentId]
    );
  }

  const [[studentRow]] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [studentId]);
  if (!studentRow) {
    return { student: null, newlyUnlockedBadges: [] };
  }

  // Gather counts to evaluate achievement badge triggers
  const [
    [[mathCount]],
    [[readCount]],
    [[questCount]],
    [[spellingGreat]],
    [[financeCount]],
    [unlockedRows],
  ] = await Promise.all([
    pool.query(
      'SELECT COUNT(*) AS cnt FROM homework_sessions WHERE student_id = ? AND is_completed = TRUE',
      [studentId]
    ),
    pool.query('SELECT COUNT(*) AS cnt FROM reading_sessions WHERE student_id = ?', [studentId]),
    pool.query(
      `SELECT COUNT(*) AS cnt FROM skill_quest_runs WHERE student_id = ? AND ${PASSED_SCORE_SQL}`,
      [studentId]
    ),
    pool.query(
      `SELECT COUNT(*) AS cnt FROM skill_quest_runs
       WHERE student_id = ? AND quest_type = 'spelling_bee' AND ${PASSED_SCORE_SQL}`,
      [studentId]
    ),
    pool.query(
      `SELECT COUNT(*) AS cnt FROM finance_sessions WHERE student_id = ? AND ${PASSED_SCORE_SQL}`,
      [studentId]
    ),
    pool.query('SELECT item_key FROM student_unlocked_items WHERE student_id = ?', [studentId]),
  ]);

  let vehicleCount = 0;
  let toyCount = 0;
  let hasLegendary = false;
  for (const row of unlockedRows) {
    const catalogItem = SHOP_ITEM_BY_KEY.get(row.item_key);
    if (!catalogItem) continue;
    if (catalogItem.category === 'vehicle') vehicleCount++;
    if (catalogItem.category === 'toy') toyCount++;
    if (catalogItem.rarity === 'legendary') hasLegendary = true;
  }

  const earnedKeys = new Set(extraBadgeKeys || []);
  if (Number(studentRow.stars_total) > 0) earnedKeys.add('first_spark');
  if (Number(mathCount.cnt) >= 1) earnedKeys.add('math_explorer');
  if (Number(readCount.cnt) >= 1) earnedKeys.add('bookworm');
  if (Number(questCount.cnt) >= 1) earnedKeys.add('quest_champion');
  if (Number(spellingGreat.cnt) >= 1) earnedKeys.add('spelling_star');
  if (Number(financeCount.cnt) >= 1) earnedKeys.add('penny_saver');
  if (Number(financeCount.cnt) >= 3) earnedKeys.add('money_whiz');
  if (Number(studentRow.current_streak_days) >= 3) earnedKeys.add('streak_3');
  if (Number(studentRow.current_streak_days) >= 5) earnedKeys.add('streak_5');
  if (vehicleCount >= 3) earnedKeys.add('pro_driver');
  if (toyCount >= 3) earnedKeys.add('toy_collector');
  if (unlockedRows.length >= 15) earnedKeys.add('super_collector');
  if (hasLegendary) earnedKeys.add('legendary_saver');

  const [existingRows] = await pool.query(
    'SELECT badge_key FROM student_badges WHERE student_id = ?',
    [studentId]
  );
  const existingKeys = new Set(existingRows.map((r) => r.badge_key));

  const newlyUnlockedBadges = [];
  for (const badge of BADGE_CATALOG) {
    if (earnedKeys.has(badge.badgeKey) && !existingKeys.has(badge.badgeKey)) {
      await pool.query(
        `INSERT IGNORE INTO student_badges (student_id, badge_key, title, icon_emoji, description)
         VALUES (?, ?, ?, ?, ?)`,
        [studentId, badge.badgeKey, badge.title, badge.iconEmoji, badge.description]
      );
      newlyUnlockedBadges.push({
        badgeKey: badge.badgeKey,
        title: badge.title,
        iconEmoji: badge.iconEmoji,
        description: badge.description,
      });
    }
  }

  return {
    student: mapStudentRow(studentRow),
    newlyUnlockedBadges,
  };
}

/**
 * Returns full Star Shop catalog + Trophy Shelf badge status for a child.
 */
export async function getRewardsSummaryForStudent(studentId) {
  await ensureRewardsMultiSlotSchema();
  // Ensure existing qualifying badges are synced on visit
  await awardStarsAndCheckBadges(studentId, 0, []);

  const [[studentRow]] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [studentId]);
  const [unlockedRows] = await pool.query(
    'SELECT item_key, unlocked_at FROM student_unlocked_items WHERE student_id = ?',
    [studentId]
  );
  const [badgeRows] = await pool.query(
    'SELECT badge_key, earned_at FROM student_badges WHERE student_id = ?',
    [studentId]
  );

  const unlockedMap = new Map(unlockedRows.map((r) => [r.item_key, r.unlocked_at]));
  const badgeMap = new Map(badgeRows.map((r) => [r.badge_key, r.earned_at]));
  const student = mapStudentRow(studentRow);

  const shopItems = SHOP_CATALOG.map((item) => {
    const unlocked = item.costStars === 0 || unlockedMap.has(item.itemKey);
    const equipped = unlocked && isShopItemEquipped(student, item);

    return {
      ...item,
      unlocked,
      equipped,
      unlockedAt: unlockedMap.get(item.itemKey) || null,
    };
  });

  const badges = BADGE_CATALOG.map((b) => ({
    ...b,
    earned: badgeMap.has(b.badgeKey),
    earnedAt: badgeMap.get(b.badgeKey) || null,
  }));

  return {
    student,
    shopItems,
    badges,
  };
}
