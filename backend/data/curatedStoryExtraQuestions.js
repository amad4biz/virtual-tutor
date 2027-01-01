/**
 * Additional grounded comprehension questions so all 28 K–6 curated reading stories
 * have 4 multiple-choice questions (matching the 75% / 3-of-4 passing rule).
 */
export const CURATED_STORY_EXTRA_QUESTIONS = {
  // Grade 0 (K) — currently 2 each, adding 2 -> 4
  'k-sunny-pup': [
    {
      question: 'Where does Pip like to run?',
      choices: ['In the sun', 'In the snow', 'On a boat', 'In a cave'],
      correctChoice: 'In the sun',
      explanation: 'Spot on! Pip can run in the sun!',
    },
    {
      question: 'What fun action word is repeated at the end of the story?',
      choices: ['Hop', 'Sleep', 'Swim', 'Sing'],
      correctChoice: 'Hop',
      explanation: 'Great reading! The story ends with "Hop, Pip, hop!"',
    },
  ],
  'k-red-hat-cat': [
    {
      question: 'What color is Max the cat?',
      choices: ['Soft gray', 'Bright green', 'Yellow', 'Purple'],
      correctChoice: 'Soft gray',
      explanation: 'Right! Max is a soft gray cat.',
    },
    {
      question: 'Where is the big red hat sitting?',
      choices: ['By the mat', 'In a tree', 'On a bus', 'In the tub'],
      correctChoice: 'By the mat',
      explanation: 'Great detail! He sits in a big red hat by the mat.',
    },
  ],
  'k-ten-shiny-bugs': [
    {
      question: 'How many blue bugs are on the green leaf?',
      choices: ['Two', 'One', 'Five', 'Ten'],
      correctChoice: 'Two',
      explanation: 'Nice counting! There are two blue bugs on the leaf.',
    },
    {
      question: 'What color is the tiny bee?',
      choices: ['Yellow', 'Red', 'Pink', 'Brown'],
      correctChoice: 'Yellow',
      explanation: 'Yes! There is a tiny yellow bee on the leaf.',
    },
  ],
  'k-moon-rocket': [
    {
      question: 'What color is the little rocket?',
      choices: ['Red', 'Green', 'Brown', 'Black'],
      correctChoice: 'Red',
      explanation: 'Spot on! Our little red rocket zooms up to the moon.',
    },
    {
      question: 'How does the rocket countdown start?',
      choices: ['Three, two, one, zoom!', 'Ten, nine, sleep!', 'Five, six, stop!', 'One, two, splash!'],
      correctChoice: 'Three, two, one, zoom!',
      explanation: 'Awesome! The countdown goes "Three, two, one, zoom!"',
    },
  ],

  // Grade 1 — currently 2 each, adding 2 -> 4
  'g1-frog-pond': [
    {
      question: 'What sound did the frog make when he jumped in?',
      choices: ['Splish, splash!', 'Tick, tock!', 'Beep, beep!', 'Buzz, buzz!'],
      correctChoice: 'Splish, splash!',
      explanation: 'Great reading! Splish, splash! He jumped right into the water.',
    },
    {
      question: 'How did the water in the pond feel?',
      choices: ['Cool', 'Boiling hot', 'Frozen solid', 'Dry'],
      correctChoice: 'Cool',
      explanation: 'Nice detail! He jumped into the cool water.',
    },
  ],
  'g1-baking-pancakes': [
    {
      question: 'Who helped Milo make Saturday pancakes?',
      choices: ['Dad', 'Grandma', 'His teacher', 'A neighbor'],
      correctChoice: 'Dad',
      explanation: 'Yes! Milo and Dad mixed the batter together.',
    },
    {
      question: 'What color was the big mixing bowl?',
      choices: ['Yellow', 'Blue', 'Red', 'Green'],
      correctChoice: 'Yellow',
      explanation: 'Sharp eyes! They mixed everything in a big yellow bowl.',
    },
  ],
  'g1-rainy-boots': [
    {
      question: 'Where did Zara stomp in her bright yellow boots?',
      choices: ['Into a big puddle', 'On a sandy beach', 'Inside her bedroom', 'Up a ladder'],
      correctChoice: 'Into a big puddle',
      explanation: 'Splash! Zara stomped right into a big puddle.',
    },
    {
      question: 'Where were the raindrops tapping?',
      choices: ['On the window', 'On a bicycle', 'On a chalkboard', 'On a mailbox'],
      correctChoice: 'On the window',
      explanation: 'Spot on! Raindrops tapped on the window like tiny drums.',
    },
  ],
  'g1-lost-teddy': [
    {
      question: 'When did Leo notice Barnaby Bear was missing?',
      choices: ['At bedtime', 'At lunch', 'On the school bus', 'At the park'],
      correctChoice: 'At bedtime',
      explanation: 'Right! Leo could not find his bear at bedtime.',
    },
    {
      question: 'Which two places did Leo check BEFORE spotting the backpack?',
      choices: [
        'Under the bed and inside the toy box',
        'In the kitchen and the garage',
        'In the yard and the mailbox',
        'Under the couch and in the tub',
      ],
      correctChoice: 'Under the bed and inside the toy box',
      explanation: 'Great memory! He checked under the bed and inside the toy box first.',
    },
  ],

  // Grade 2 — currently 2 each, adding 2 -> 4
  'g2-kite-hill': [
    {
      question: 'What pattern was on Sam and Nia’s kite?',
      choices: ['Bright stripes', 'Polka dots', 'Silver stars', 'Checkered squares'],
      correctChoice: 'Bright stripes',
      explanation: 'Nice detail! They flew their bright striped kite.',
    },
    {
      question: 'What kind of trees did the kite fly high above?',
      choices: ['Pine trees', 'Palm trees', 'Apple trees', 'Maple trees'],
      correctChoice: 'Pine trees',
      explanation: 'Spot on! The long tail floated high above the pine trees.',
    },
  ],
  'g2-busy-beavers': [
    {
      question: 'How many brown beavers were working by the creek?',
      choices: ['Two', 'Four', 'Six', 'One'],
      correctChoice: 'Two',
      explanation: 'Great reading! Two brown beavers worked down by the rushing creek.',
    },
    {
      question: 'What two materials did the beavers stack tightly together?',
      choices: ['Branches and mud', 'Sand and shells', 'Bricks and glass', 'Leaves and snow'],
      correctChoice: 'Branches and mud',
      explanation: 'Right! They stacked branches and mud tightly to build their cozy lodge.',
    },
  ],
  'g2-space-museum': [
    {
      question: 'What did Omar do when Mars and Saturn zoomed past?',
      choices: ['He gasped in amazement', 'He fell asleep', 'He ran outside', 'He closed his eyes'],
      correctChoice: 'He gasped in amazement',
      explanation: 'Awesome! Omar gasped when red Mars and ringed Saturn zoomed past!',
    },
    {
      question: 'How does the story describe Mars and Saturn?',
      choices: ['Red Mars and ringed Saturn', 'Green Mars and tiny Saturn', 'Blue Mars and icy Saturn', 'Yellow Mars and striped Saturn'],
      correctChoice: 'Red Mars and ringed Saturn',
      explanation: 'Sharp detail! The story calls them red Mars and ringed Saturn.',
    },
  ],
  'g2-library-turtle': [
    {
      question: 'Which day of the week did kids gather around Shelly’s tank?',
      choices: ['Every Friday', 'Every Monday', 'Every Tuesday', 'Every Sunday'],
      correctChoice: 'Every Friday',
      explanation: 'Great catch! Every Friday, kids gathered around the glass tank.',
    },
    {
      question: 'What kind of turtle was Shelly?',
      choices: ['A painted turtle', 'A sea turtle', 'A snapping turtle', 'A desert tortoise'],
      correctChoice: 'A painted turtle',
      explanation: 'Spot on! Shelly was a painted turtle who loved storytime.',
    },
  ],

  // Grade 3 — currently 2 each, adding 2 -> 4
  'g3-lantern-maple': [
    {
      question: 'What was the tall maple tree near?',
      choices: ['The garden gate', 'The rocky beach', 'The library steps', 'The soccer field'],
      correctChoice: 'The garden gate',
      explanation: 'Great eye! The maple branch was near the garden gate.',
    },
    {
      question: 'What color glow did Maya’s paper lantern shine?',
      choices: ['Warm golden glow', 'Icy blue glow', 'Bright green glow', 'Dark purple glow'],
      correctChoice: 'Warm golden glow',
      explanation: 'Lovely detail! Fireflies danced around the warm golden glow.',
    },
  ],
  'g3-robot-garden': [
    {
      question: 'What did Aliou use while tinkering to build Sprout?',
      choices: ['Gears and wires', 'Clay and paint', 'Wood and rope', 'Paper and tape'],
      correctChoice: 'Gears and wires',
      explanation: 'Spot on! Aliou spent weeks tinkering with gears and wires.',
    },
    {
      question: 'What plants did Sprout water each sunny morning?',
      choices: ['Rows of bright red tomatoes', 'Tall yellow sunflowers', 'Baskets of green apples', 'Pots of purple tulips'],
      correctChoice: 'Rows of bright red tomatoes',
      explanation: 'Great reading! Sprout watered rows of bright red tomatoes without spilling a drop.',
    },
  ],
  'g3-soccer-comeback': [
    {
      question: 'What was the name of Kadiatou’s soccer team?',
      choices: ['The Eagles', 'The Tigers', 'The Rockets', 'The Sharks'],
      correctChoice: 'The Eagles',
      explanation: 'Nice catch! The Eagles trailed by a single goal before the big pass.',
    },
    {
      question: 'Where was Kadiatou’s teammate standing wide open?',
      choices: ['Near the corner flag', 'Behind the bench', 'By the scoreboard', 'Inside the locker room'],
      correctChoice: 'Near the corner flag',
      explanation: 'Great teamwork detail! Her teammate was wide open near the corner flag.',
    },
  ],
  'g3-mystery-compass': [
    {
      question: 'What was wrapped around the shiny brass compass?',
      choices: ['A faded trail map', 'A red ribbon', 'A silver chain', 'A wool scarf'],
      correctChoice: 'A faded trail map',
      explanation: 'Great detective reading! The brass compass was wrapped in a faded trail map.',
    },
    {
      question: 'Which direction did Diego line the red needle up with?',
      choices: ['North', 'South', 'East', 'West'],
      correctChoice: 'North',
      explanation: 'Spot on! He lined the red needle up with North to read the trail map.',
    },
  ],

  // Grade 4 — currently 3 each, adding 1 -> 4
  'g4-tide-pool': [
    {
      question: 'What are hermit crabs searching for beneath the swaying green seaweed?',
      choices: [
        'Larger empty shells to turn into new homes',
        'Shiny coins dropped by sailors',
        'Warm sand dunes above the waves',
        'Floating pieces of driftwood',
      ],
      correctChoice: 'Larger empty shells to turn into new homes',
      explanation: 'Great detail! Clever hermit crabs scuttle sideways looking for larger empty shells.',
    },
  ],
  'g4-volcano-lab': [
    {
      question: 'What did Noah and Priya hide inside the volcano’s summit crater?',
      choices: ['A plastic bottle', 'A glass jar of sand', 'A tiny flashlight', 'A metal bell'],
      correctChoice: 'A plastic bottle',
      explanation: 'Sharp eyes! They tucked a hidden plastic bottle inside the summit crater to hold the mixture.',
    },
  ],
  'g4-monarch-journey': [
    {
      question: 'About how far can a single monarch butterfly flutter southward each autumn?',
      choices: ['Up to three thousand miles', 'About thirty miles', 'Up to three hundred miles', 'Just across one meadow'],
      correctChoice: 'Up to three thousand miles',
      explanation: 'Amazing nature fact! Weighing less than a paper clip, monarchs travel up to 3,000 miles.',
    },
  ],
  'g4-solar-oven': [
    {
      question: 'Why did Sofia tape clear plastic wrap tightly across the pizza box opening?',
      choices: [
        'To create a transparent window that traps solar heat inside',
        'To block sunlight from reaching the food',
        'To make the box waterproof in the rain',
        'To keep the lid from ever opening again',
      ],
      correctChoice: 'To create a transparent window that traps solar heat inside',
      explanation: 'Smart engineering! The plastic wrap window lets sunlight in while trapping warm air inside.',
    },
  ],

  // Grade 5 — currently 3 each, adding 1 -> 4
  'g5-telescope-roof': [
    {
      question: 'What did Elena check before aligning the telescope’s slender finder scope?',
      choices: ['Her laminated star chart', 'A weather radio', 'Her backpack compass', 'A printed calendar'],
      correctChoice: 'Her laminated star chart',
      explanation: 'Great detail! Elena checked her laminated star chart to find Saturn low in the southern sky.',
    },
  ],
  'g5-coral-architects': [
    {
      question: 'About how wide is a single coral polyp?',
      choices: ['No wider than a pencil eraser', 'As wide as a car tire', 'As large as a dinner plate', 'As tall as a pine tree'],
      correctChoice: 'No wider than a pencil eraser',
      explanation: 'Incredible! Even though each polyp is tiny, millions together engineer towering reefs.',
    },
  ],
  'g5-printing-press': [
    {
      question: 'In which city and country did Johannes Gutenberg build his printing press?',
      choices: ['Mainz, Germany', 'Rome, Italy', 'Paris, France', 'London, England'],
      correctChoice: 'Mainz, Germany',
      explanation: 'Spot on! Goldsmith Johannes Gutenberg developed his movable-type press in Mainz, Germany.',
    },
  ],
  'g5-bridge-engineers': [
    {
      question: 'How many heavy textbooks did Marcus’s redesigned truss bridge hold without a creak?',
      choices: ['Twelve heavy textbooks', 'Three dictionaries', 'Five notebooks', 'Two wooden blocks'],
      correctChoice: 'Twelve heavy textbooks',
      explanation: 'Awesome engineering! Adding diagonal braces turned wobbly squares into strong triangles holding 12 textbooks.',
    },
  ],

  // Grade 6 — currently 3 each, adding 1 -> 4
  'g6-renewable-wind': [
    {
      question: 'What are a wind turbine’s sculpted aerodynamic blades shaped much like?',
      choices: ['The wings of an airplane', 'Flat wooden paddles', 'Round bicycle wheels', 'Giant soup spoons'],
      correctChoice: 'The wings of an airplane',
      explanation: 'Great science detail! Airplane-wing-shaped blades catch steady air currents smoothly.',
    },
  ],
  'g6-deep-bioluminescence': [
    {
      question: 'How does a female anglerfish use her bioluminescent light in the midnight zone?',
      choices: [
        'She dangles a glowing lure above her jaws to attract curious prey',
        'She flashes her belly to blend in with moonlight',
        'She heats up the icy water around her nest',
        'She signals submarines near the ocean surface',
      ],
      correctChoice: 'She dangles a glowing lure above her jaws to attract curious prey',
      explanation: 'Spot on! The anglerfish uses her glowing lure to draw curious prey in total darkness.',
    },
  ],
  'g6-mars-rover': [
    {
      question: 'How long can radio signals take to travel one way between Earth and Mars?',
      choices: ['Four to twenty-two minutes', 'Less than one second', 'Two to three full days', 'Exactly one hour'],
      correctChoice: 'Four to twenty-two minutes',
      explanation: 'Great space math! Even at the speed of light, signals take 4 to 22 minutes one way across space.',
    },
  ],
  'g6-silk-road': [
    {
      question: 'Which two lively oasis trading hubs are named as places where merchants rested and bartered?',
      choices: ['Samarkand and Kashgar', 'Athens and Sparta', 'Cairo and Timbuktu', 'Venice and Lisbon'],
      correctChoice: 'Samarkand and Kashgar',
      explanation: 'Sharp historical reading! Traders paused at oasis hubs like Samarkand and Kashgar to trade goods.',
    },
  ],
};
