/**
 * Curated K-6 Content Library Seeder
 * - 28 engaging Reading Passages (4 per grade K..6) with 2 comprehension questions each
 * - 14 K-6 Math Concepts (2 per grade K..6) with storyboards & Twin Problem practice presets
 */

export const CURATED_STORIES = [
  // ==================== KINDERGARTEN (Grade 0) ====================
  {
    slug: 'k-sunny-pup',
    gradeLevel: 0,
    theme: 'Animals',
    title: 'Pip the Sunny Pup',
    text: 'Pip is a little brown pup. Pip can run in the sun and dig in the soft mud. Hop, Pip, hop!',
    questions: [
      {
        question: 'What kind of animal is Pip?',
        choices: ['A little brown pup', 'A green frog', 'A sleepy owl', 'A red bug'],
        correctChoice: 'A little brown pup',
        explanation: 'Right! Pip is a little brown pup.',
      },
      {
        question: 'What does Pip like to do in the soft mud?',
        choices: ['Dig', 'Swim', 'Fly', 'Nap'],
        correctChoice: 'Dig',
        explanation: 'Great reading! Pip loves to dig in the soft mud.',
      },
    ],
  },
  {
    slug: 'k-red-hat-cat',
    gradeLevel: 0,
    theme: 'Animals',
    title: 'Max and the Big Red Hat',
    text: 'Max is a soft gray cat. He sits in a big red hat by the mat. Max takes a cozy nap in the sun!',
    questions: [
      {
        question: 'What color is the big hat?',
        choices: ['Red', 'Blue', 'Green', 'Pink'],
        correctChoice: 'Red',
        explanation: 'Yes! Max sits in a big red hat.',
      },
      {
        question: 'What does Max do in the sun?',
        choices: ['Takes a cozy nap', 'Bakes a pie', 'Rides a bike', 'Sings a song'],
        correctChoice: 'Takes a cozy nap',
        explanation: 'Spot on! Max takes a cozy nap.',
      },
    ],
  },
  {
    slug: 'k-ten-shiny-bugs',
    gradeLevel: 0,
    theme: 'Nature',
    title: 'Tiny Bugs on a Green Leaf',
    text: 'Look on the big green leaf! I see one red bug, two blue bugs, and a tiny yellow bee. Buzz, little bee!',
    questions: [
      {
        question: 'Where are the tiny bugs resting?',
        choices: ['On a big green leaf', 'In a blue shoe', 'On a snow hill', 'Inside a box'],
        correctChoice: 'On a big green leaf',
        explanation: 'Awesome! The bugs are on a big green leaf.',
      },
      {
        question: 'What sound does the yellow bee make?',
        choices: ['Buzz', 'Moo', 'Quack', 'Meow'],
        correctChoice: 'Buzz',
        explanation: 'Yes! The tiny yellow bee goes buzz!',
      },
    ],
  },
  {
    slug: 'k-moon-rocket',
    gradeLevel: 0,
    theme: 'Space',
    title: 'Zoom to the Bright Moon',
    text: 'Three, two, one, zoom! Our little red rocket goes up, up, up to the bright moon. Wave hello to the stars!',
    questions: [
      {
        question: 'Where does the red rocket fly?',
        choices: ['To the bright moon', 'To the deep sea', 'To the mud pit', 'To the bus stop'],
        correctChoice: 'To the bright moon',
        explanation: 'Blast off! The rocket zooms up to the bright moon.',
      },
      {
        question: 'Who do we wave hello to in the sky?',
        choices: ['The stars', 'The frogs', 'The ducks', 'The trucks'],
        correctChoice: 'The stars',
        explanation: 'Great job! We wave hello to the stars.',
      },
    ],
  },

  // ==================== GRADE 1 ====================
  {
    slug: 'g1-frog-pond',
    gradeLevel: 1,
    theme: 'Animals',
    title: 'The Green Frog at the Pond',
    text: 'A small green frog sat on a flat log by the pond. Splish, splash! He jumped right into the cool water to catch a shiny bug.',
    questions: [
      {
        question: 'Where was the green frog sitting before he jumped?',
        choices: ['On a flat log', 'In a maple tree', 'On a windy hill', 'Inside a shell'],
        correctChoice: 'On a flat log',
        explanation: 'Spot on! The frog sat on a flat log by the pond.',
      },
      {
        question: 'Why did the frog jump into the cool water?',
        choices: ['To catch a shiny bug', 'To chase a kite', 'To find a lantern', 'To hide from rain'],
        correctChoice: 'To catch a shiny bug',
        explanation: 'Awesome reading! He splashed in to catch a shiny bug.',
      },
    ],
  },
  {
    slug: 'g1-baking-pancakes',
    gradeLevel: 1,
    theme: 'Friendship',
    title: 'Saturday Blueberry Pancakes',
    text: 'Milo and Dad mixed flour, milk, and sweet blue berries in a big yellow bowl. Soon five warm pancakes sizzled on the pan. Yum!',
    questions: [
      {
        question: 'What fruit did Milo and Dad put in the bowl?',
        choices: ['Blue berries', 'Green apples', 'Yellow lemons', 'Red cherries'],
        correctChoice: 'Blue berries',
        explanation: 'Delicious! They mixed sweet blue berries into the batter.',
      },
      {
        question: 'How many warm pancakes sizzled on the pan?',
        choices: ['Five', 'Two', 'Ten', 'One'],
        correctChoice: 'Five',
        explanation: 'Great detail! Five warm pancakes sizzled on the pan.',
      },
    ],
  },
  {
    slug: 'g1-rainy-boots',
    gradeLevel: 1,
    theme: 'Nature',
    title: 'Yellow Boots in the Rain',
    text: 'Raindrops tapped on the window like tiny drums. Zara pulled on her bright yellow boots and stomped right into a big puddle. Splash!',
    questions: [
      {
        question: 'What did the raindrops sound like on the window?',
        choices: ['Tiny drums', 'Loud horns', 'Soft bells', 'Barking dogs'],
        correctChoice: 'Tiny drums',
        explanation: 'Nice catch! Raindrops tapped on the window like tiny drums.',
      },
      {
        question: 'What color were Zara’s rain boots?',
        choices: ['Bright yellow', 'Dark purple', 'Snow white', 'Shiny silver'],
        correctChoice: 'Bright yellow',
        explanation: 'Yes! Zara pulled on her bright yellow boots.',
      },
    ],
  },
  {
    slug: 'g1-lost-teddy',
    gradeLevel: 1,
    theme: 'Mystery',
    title: 'Where Is Barnaby Bear?',
    text: 'Leo could not find his fuzzy brown bear at bedtime. He checked under the bed and inside the toy box. Look! Barnaby was peeking out of Leo’s backpack!',
    questions: [
      {
        question: 'What was Leo looking for at bedtime?',
        choices: ['His fuzzy brown bear', 'His red soccer ball', 'His blue mittens', 'His story book'],
        correctChoice: 'His fuzzy brown bear',
        explanation: 'Right! Leo was looking for Barnaby, his fuzzy brown bear.',
      },
      {
        question: 'Where was Barnaby Bear hiding?',
        choices: ['Inside Leo’s backpack', 'On the kitchen table', 'In the backyard', 'Under the sofa'],
        correctChoice: 'Inside Leo’s backpack',
        explanation: 'Super detective! Barnaby was peeking out of Leo’s backpack.',
      },
    ],
  },

  // ==================== GRADE 2 ====================
  {
    slug: 'g2-kite-hill',
    gradeLevel: 2,
    theme: 'Adventure',
    title: 'The Striped Kite on Windy Hill',
    text: 'Sam and Nia ran up the grassy hill with their bright striped kite. A gentle breeze lifted the long tail high above the pine trees.',
    questions: [
      {
        question: 'Who ran up the grassy hill together?',
        choices: ['Sam and Nia', 'Maya and Elena', 'Pip and Sam', 'Leo and Maya'],
        correctChoice: 'Sam and Nia',
        explanation: 'Correct! Sam and Nia ran up the hill with their striped kite.',
      },
      {
        question: 'What lifted the kite’s long tail above the pine trees?',
        choices: ['A gentle breeze', 'A giant bird', 'A long ladder', 'A wind turbine'],
        correctChoice: 'A gentle breeze',
        explanation: 'Nice detail! A gentle breeze lifted the kite high above the pine trees.',
      },
    ],
  },
  {
    slug: 'g2-busy-beavers',
    gradeLevel: 2,
    theme: 'Animals',
    title: 'Busy Beavers Build a Dam',
    text: 'Down by the rushing creek, two brown beavers chewed sturdy twigs with their sharp front teeth. They stacked branches and mud tightly to build a cozy lodge for winter.',
    questions: [
      {
        question: 'What did the beavers use to chew sturdy twigs?',
        choices: ['Their sharp front teeth', 'Their flat tails', 'Heavy stones', 'Long sticks'],
        correctChoice: 'Their sharp front teeth',
        explanation: 'Great science fact! Beavers chew twigs with their sharp front teeth.',
      },
      {
        question: 'Why did the beavers stack branches and mud together?',
        choices: ['To build a cozy lodge for winter', 'To make a playground slide', 'To catch flying bugs', 'To paint a picture'],
        correctChoice: 'To build a cozy lodge for winter',
        explanation: 'Spot on! They built a cozy lodge for winter.',
      },
    ],
  },
  {
    slug: 'g2-space-museum',
    gradeLevel: 2,
    theme: 'Space',
    title: 'A Trip to the Space Dome',
    text: 'Class 2B sat beneath the dark planetarium dome as glowing planets spun overhead. Omar gasped when red Mars and ringed Saturn zoomed right past their seats!',
    questions: [
      {
        question: 'Where did Class 2B sit to watch the glowing planets?',
        choices: ['Beneath the dark planetarium dome', 'Inside a yellow submarine', 'On top of a sandy hill', 'Behind a school stage'],
        correctChoice: 'Beneath the dark planetarium dome',
        explanation: 'Yes! They sat beneath the dark planetarium dome.',
      },
      {
        question: 'Which two planets zoomed past Omar’s seat?',
        choices: ['Mars and Saturn', 'Earth and Pluto', 'Venus and Mercury', 'Neptune and Jupiter'],
        correctChoice: 'Mars and Saturn',
        explanation: 'Awesome memory! Red Mars and ringed Saturn zoomed overhead.',
      },
    ],
  },
  {
    slug: 'g2-library-turtle',
    gradeLevel: 2,
    theme: 'Friendship',
    title: 'Shelly the Library Turtle',
    text: 'Every Friday, kids gathered around a glass tank in the corner of the town library. Shelly the painted turtle loved stretching her neck whenever someone read a story aloud!',
    questions: [
      {
        question: 'Where did Shelly the painted turtle live?',
        choices: ['In a glass tank at the town library', 'In a treehouse', 'On a pirate ship', 'Inside a fire station'],
        correctChoice: 'In a glass tank at the town library',
        explanation: 'Correct! Shelly lived in a glass tank in the corner of the town library.',
      },
      {
        question: 'When did Shelly stretch her neck to listen?',
        choices: ['Whenever someone read a story aloud', 'When the lights turned off', 'Only on Mondays', 'During a thunderstorm'],
        correctChoice: 'Whenever someone read a story aloud',
        explanation: 'How sweet! Shelly loved listening to kids read aloud.',
      },
    ],
  },

  // ==================== GRADE 3 ====================
  {
    slug: 'g3-lantern-maple',
    gradeLevel: 3,
    theme: 'Nature',
    title: 'The Lantern in the Maple Tree',
    text: 'Maya hung a bright paper lantern on the tall maple branch near the garden gate. As evening arrived, fireflies danced around the warm golden glow.',
    questions: [
      {
        question: 'Where did Maya hang the bright paper lantern?',
        choices: [
          'On the tall maple branch',
          'Inside the kitchen window',
          'On a rocky tide pool',
          'On the roof telescope',
        ],
        correctChoice: 'On the tall maple branch',
        explanation: 'You noticed that detail! Maya hung it on the tall maple branch near the garden gate.',
      },
      {
        question: 'What danced around the golden glow when evening arrived?',
        choices: ['Fireflies', 'Butterflies', 'Hermit crabs', 'Pine cones'],
        correctChoice: 'Fireflies',
        explanation: 'Wonderful comprehension! Fireflies danced around the warm golden glow.',
      },
    ],
  },
  {
    slug: 'g3-robot-garden',
    gradeLevel: 3,
    theme: 'Science',
    title: 'Aliou’s Clever Garden Robot',
    text: 'After weeks of tinkering with gears and wires, Aliou built a rolling blue robot named Sprout. Each sunny morning, Sprout rolled down the garden path to water rows of bright red tomatoes without spilling a single drop.',
    questions: [
      {
        question: 'What was the name of Aliou’s rolling blue robot?',
        choices: ['Sprout', 'Zippy', 'Bolt', 'Comet'],
        correctChoice: 'Sprout',
        explanation: 'Spot on! Aliou named his clever robot Sprout.',
      },
      {
        question: 'What helpful job did Sprout do every sunny morning?',
        choices: [
          'Watered rows of bright red tomatoes',
          'Painted the garden fence',
          'Baked blueberry pancakes',
          'Swept the library floor',
        ],
        correctChoice: 'Watered rows of bright red tomatoes',
        explanation: 'Awesome reading! Sprout carefully watered the rows of tomatoes.',
      },
    ],
  },
  {
    slug: 'g3-soccer-comeback',
    gradeLevel: 3,
    theme: 'Sports',
    title: 'The Last-Minute Soccer Pass',
    text: 'With only two minutes left on the scoreboard, the Eagles trailed by a single goal. Instead of rushing a wild shot, Kadiatou spotted her teammate wide open near the corner flag and sent a crisp pass across the grass. Goal!',
    questions: [
      {
        question: 'How much time was left on the scoreboard?',
        choices: ['Two minutes', 'Twenty minutes', 'Ten seconds', 'One hour'],
        correctChoice: 'Two minutes',
        explanation: 'Great attention to detail! Only two minutes remained.',
      },
      {
        question: 'Why did Kadiatou pass the ball instead of rushing a shot?',
        choices: [
          'She spotted her teammate wide open near the corner flag',
          'Her shoelace came untied',
          'The referee blew the whistle',
          'It started to snow',
        ],
        correctChoice: 'She spotted her teammate wide open near the corner flag',
        explanation: 'Great teamwork insight! Passing to her open teammate scored the tying goal.',
      },
    ],
  },
  {
    slug: 'g3-mystery-compass',
    gradeLevel: 3,
    theme: 'Mystery',
    title: 'The Secret of the Brass Compass',
    text: 'Inside Grandmother’s cedar chest, Diego discovered a shiny brass compass wrapped in a faded trail map. When he lined the red needle up with North, a dotted line pointed straight toward three twin oaks behind the old barn.',
    questions: [
      {
        question: 'Where did Diego discover the shiny brass compass?',
        choices: [
          'Inside Grandmother’s cedar chest',
          'Beneath a wooden bridge',
          'Inside his school locker',
          'On a sandy beach',
        ],
        correctChoice: 'Inside Grandmother’s cedar chest',
        explanation: 'Exact match! He found it wrapped in a trail map inside the cedar chest.',
      },
      {
        question: 'What landmark did the dotted line point toward?',
        choices: [
          'Three twin oaks behind the old barn',
          'A lighthouse by the harbor',
          'A waterfall in the mountains',
          'A clock tower downtown',
        ],
        correctChoice: 'Three twin oaks behind the old barn',
        explanation: 'Great detective reading! The trail pointed toward the oaks behind the old barn.',
      },
    ],
  },

  // ==================== GRADE 4 ====================
  {
    slug: 'g4-tide-pool',
    gradeLevel: 4,
    theme: 'Nature',
    title: 'Secret Life in the Tide Pool',
    text: 'When the ocean waves retreat at low tide, rocky pools reveal tiny worlds. Orange sea stars cling tightly to smooth stones while hermit crabs scuttle beneath swaying seaweed.',
    questions: [
      {
        question: 'When do the rocky tide pools reveal their tiny worlds?',
        choices: ['At low tide when waves retreat', 'During a winter snowstorm', 'Only at midnight', 'On top of a prairie'],
        correctChoice: 'At low tide when waves retreat',
        explanation: 'Great science reading! Low tide lets the rocky pools appear.',
      },
      {
        question: 'Which two sea creatures are described in the tide pool?',
        choices: ['Sea stars and hermit crabs', 'Whales and dolphins', 'Frogs and fireflies', 'Owls and puppies'],
        correctChoice: 'Sea stars and hermit crabs',
        explanation: 'Spot on! Orange sea stars and hermit crabs share the tide pool.',
      },
    ],
  },
  {
    slug: 'g4-volcano-lab',
    gradeLevel: 4,
    theme: 'Science',
    title: 'The Great Science Fair Volcano',
    text: 'Noah and Priya sculpted a jagged mountain from papier-mache and painted rocky ridges along its slopes. When they poured warm vinegar into the hidden baking-soda crater, foamy orange lava fizzed dramatically down every trail.',
    questions: [
      {
        question: 'What two kitchen ingredients triggered the foamy lava eruption?',
        choices: [
          'Warm vinegar and baking soda',
          'Cold milk and flour',
          'Lemon juice and ice cubes',
          'Sugar and olive oil',
        ],
        correctChoice: 'Warm vinegar and baking soda',
        explanation: 'Awesome chemistry! Mixing vinegar and baking soda creates fizzing carbon dioxide bubbles.',
      },
      {
        question: 'What material did Noah and Priya use to sculpt their mountain?',
        choices: ['Papier-mache', 'Solid marble', 'Plastic bricks', 'Wet sand'],
        correctChoice: 'Papier-mache',
        explanation: 'Great detail! They sculpted the volcano from papier-mache.',
      },
    ],
  },
  {
    slug: 'g4-monarch-journey',
    gradeLevel: 4,
    theme: 'Animals',
    title: 'Wings Across the Continent',
    text: 'Every autumn, millions of delicate orange-and-black monarch butterflies flutter thousands of miles southward. Using sunlight and Earth’s invisible magnetic pull as a natural compass, they navigate all the way to warm mountain forests in Mexico.',
    questions: [
      {
        question: 'How do monarch butterflies find their way south each autumn?',
        choices: [
          'Using sunlight and Earth’s magnetic pull',
          'Following highway road signs',
          'Swimming along ocean currents',
          'Riding on migrating whales',
        ],
        correctChoice: 'Using sunlight and Earth’s magnetic pull',
        explanation: 'Incredible nature fact! Monarchs use both sunlight and Earth’s magnetic field.',
      },
      {
        question: 'Where do the monarchs travel to spend the winter?',
        choices: [
          'Warm mountain forests in Mexico',
          'Frozen glaciers in Antarctica',
          'Underground desert caves',
          'Busy city rooftops',
        ],
        correctChoice: 'Warm mountain forests in Mexico',
        explanation: 'Spot on! They shelter in warm mountain forests in Mexico.',
      },
    ],
  },
  {
    slug: 'g4-solar-oven',
    gradeLevel: 4,
    theme: 'Adventure',
    title: 'Cooking S’mores with Sunlight',
    text: 'On a bright July afternoon, Sofia lined a cardboard pizza box with shiny aluminum foil and covered the lid with clear plastic wrap. Within twenty minutes in direct sunlight, trapped solar heat melted chocolate and marshmallows into gooey campfire treats—without a single match!',
    questions: [
      {
        question: 'Why did Sofia line the pizza box with shiny aluminum foil?',
        choices: [
          'To reflect sunlight into the box and trap heat',
          'To keep the box waterproof in the pool',
          'To make the box heavier in the wind',
          'To freeze the marshmallows solid',
        ],
        correctChoice: 'To reflect sunlight into the box and trap heat',
        explanation: 'Smart solar engineering! Shiny foil reflects sunlight while plastic wrap traps warmth.',
      },
      {
        question: 'How long did it take the solar oven to melt the treats?',
        choices: ['Twenty minutes', 'Two seconds', 'Three days', 'Six hours'],
        correctChoice: 'Twenty minutes',
        explanation: 'Exact detail! In twenty minutes of direct sun, the s’mores were gooey.',
      },
    ],
  },

  // ==================== GRADE 5 ====================
  {
    slug: 'g5-telescope-roof',
    gradeLevel: 5,
    theme: 'Space',
    title: 'Stargazing Through the Brass Telescope',
    text: 'Elena adjusted the brass lens carefully until Saturn floated into crisp focus. Its icy rings shimmered like silver dust across the dark velvet sky.',
    questions: [
      {
        question: 'Which planet floated into crisp focus for Elena?',
        choices: ['Saturn', 'Mars', 'Mercury', 'Neptune'],
        correctChoice: 'Saturn',
        explanation: 'Awesome! Elena focused the telescope right on Saturn.',
      },
      {
        question: 'What did Saturn’s icy rings shimmer like?',
        choices: ['Silver dust', 'Paper lanterns', 'Golden maple leaves', 'Ocean foam'],
        correctChoice: 'Silver dust',
        explanation: 'Lovely imagery! The passage compares the icy rings to silver dust.',
      },
    ],
  },
  {
    slug: 'g5-coral-architects',
    gradeLevel: 5,
    theme: 'Nature',
    title: 'Tiny Architects of the Coral Reef',
    text: 'Though coral reefs stretch for hundreds of miles and look like colorful underwater boulders, they are actually built by millions of minuscule animals called polyps. Over centuries, these tiny builders secrete limestone skeletons that shelter a quarter of all marine species.',
    questions: [
      {
        question: 'What are the tiny animals that build coral reefs called?',
        choices: ['Polyps', 'Barnacles', 'Plankton', 'Squids'],
        correctChoice: 'Polyps',
        explanation: 'Great vocabulary! Millions of tiny polyps construct coral reefs.',
      },
      {
        question: 'Roughly what fraction of marine species rely on coral reefs for shelter?',
        choices: ['A quarter (1/4)', 'One hundredth (1/100)', 'Zero', 'Nine tenths (9/10)'],
        correctChoice: 'A quarter (1/4)',
        explanation: 'Spot on! Coral reefs shelter about a quarter of all marine species.',
      },
    ],
  },
  {
    slug: 'g5-printing-press',
    gradeLevel: 5,
    theme: 'History',
    title: 'The Invention That Spread Books Everywhere',
    text: 'Before the 1440s, every book had to be copied slowly by hand, making libraries rare and costly. When Johannes Gutenberg invented movable metal type, printers could stamp hundreds of crisp pages in a single day, opening the world of reading to ordinary families.',
    questions: [
      {
        question: 'Why were books rare and expensive before the 1440s?',
        choices: [
          'Every book had to be copied slowly by hand',
          'No one knew how to make ink',
          'Trees did not grow in Europe',
          'People only read on stone tablets',
        ],
        correctChoice: 'Every book had to be copied slowly by hand',
        explanation: 'Correct! Hand-copying made every book take months to produce.',
      },
      {
        question: 'How did movable metal type change reading for ordinary families?',
        choices: [
          'Printers could make hundreds of pages quickly, making books widely available',
          'It turned books into musical instruments',
          'It banned libraries from lending stories',
          'It shrank books to the size of coins',
        ],
        correctChoice: 'Printers could make hundreds of pages quickly, making books widely available',
        explanation: 'Great historical cause-and-effect thinking!',
      },
    ],
  },
  {
    slug: 'g5-bridge-engineers',
    gradeLevel: 5,
    theme: 'Science',
    title: 'Why Triangles Make Bridges Strong',
    text: 'During an engineering challenge, Marcus noticed his square popsicle-stick frame wobbled under a stack of hardcover books. When he glued diagonal braces across each square to form linked triangles, the truss bridge supported twelve heavy textbooks without bending!',
    questions: [
      {
        question: 'What geometric shape gave Marcus’s popsicle-stick bridge extra strength?',
        choices: ['Triangles', 'Circles', 'Ovals', 'Hexagons'],
        correctChoice: 'Triangles',
        explanation: 'Spot on! Triangles distribute weight evenly and resist wobbling.',
      },
      {
        question: 'How did Marcus transform his wobbly squares into triangles?',
        choices: [
          'He glued diagonal braces across each square',
          'He soaked the sticks in cold water',
          'He removed half of the glue',
          'He painted the sticks silver',
        ],
        correctChoice: 'He glued diagonal braces across each square',
        explanation: 'Great structural engineering observation!',
      },
    ],
  },

  // ==================== GRADE 6 ====================
  {
    slug: 'g6-renewable-wind',
    gradeLevel: 6,
    theme: 'Science',
    title: 'Harvesting the Prairie Wind',
    text: 'Across the open prairie, sleek white wind turbines turn steadily against the horizon. Each sweeping rotation transforms invisible air currents into clean electricity for nearby towns.',
    questions: [
      {
        question: 'What do the sleek white wind turbines transform into clean electricity?',
        choices: ['Invisible air currents', 'Ocean tide pools', 'Maple tree branches', 'Brass lenses'],
        correctChoice: 'Invisible air currents',
        explanation: 'Exact match! Rotating blades capture kinetic energy from moving air.',
      },
      {
        question: 'Where are the wind turbines located in this passage?',
        choices: ['Across the open prairie', 'Inside a rocky cave', 'By a small frog pond', 'In a garden gate'],
        correctChoice: 'Across the open prairie',
        explanation: 'Great attention to setting! They stand across the open prairie.',
      },
    ],
  },
  {
    slug: 'g6-deep-bioluminescence',
    gradeLevel: 6,
    theme: 'Nature',
    title: 'Living Lanterns of the Midnight Zone',
    text: 'Far below the sunlit surface of the ocean lies the midnight zone, where no rays from the sun ever penetrate. To survive in total darkness, anglerfish, jellyfish, and squid rely on bioluminescence—a chemical reaction inside their bodies that produces cool, eerie blue-green light.',
    questions: [
      {
        question: 'What causes deep-sea creatures to glow in the midnight zone?',
        choices: [
          'Bioluminescence, a chemical reaction inside their bodies',
          'Reflected moonlight bouncing off icebergs',
          'Underwater volcanic spotlights',
          'Electric cables on the seafloor',
        ],
        correctChoice: 'Bioluminescence, a chemical reaction inside their bodies',
        explanation: 'Sharp science reading! Bioluminescence creates living light without heat.',
      },
      {
        question: 'Why do creatures in the midnight zone need to produce their own light?',
        choices: [
          'Sunlight never reaches that deep in the ocean',
          'Ocean water is completely frozen there',
          'It helps them fly above the waves',
          'They use it to grow tall pine trees',
        ],
        correctChoice: 'Sunlight never reaches that deep in the ocean',
        explanation: 'Correct! Total darkness makes living light vital for hunting and signaling.',
      },
    ],
  },
  {
    slug: 'g6-mars-rover',
    gradeLevel: 6,
    theme: 'Space',
    title: 'Driving a Rover Millions of Miles Away',
    text: 'Because radio signals take up to twenty minutes to travel between Earth and Mars, engineers cannot steer a Martian rover with a live joystick. Instead, teams upload carefully tested daily commands so the rover can autonomously dodge boulders, drill rock samples, and analyze ancient riverbeds.',
    questions: [
      {
        question: 'Why can’t NASA engineers drive a Mars rover using a live joystick?',
        choices: [
          'Radio signals take up to twenty minutes to travel between Earth and Mars',
          'Mars has no rocky ground to drive on',
          'Joysticks do not work indoors',
          'The rover has no wheels',
        ],
        correctChoice: 'Radio signals take up to twenty minutes to travel between Earth and Mars',
        explanation: 'Great space-science reasoning! Signal delay makes live steering impossible.',
      },
      {
        question: 'How does the rover safely navigate boulders on Mars?',
        choices: [
          'Engineers upload tested daily commands and the rover navigates autonomously',
          'Astronauts walk beside it holding flashlights',
          'It floats on a giant helium balloon',
          'It only drives in straight lines forever',
        ],
        correctChoice: 'Engineers upload tested daily commands and the rover navigates autonomously',
        explanation: 'Spot on! Daily command sequences plus onboard autonomy keep it safe.',
      },
    ],
  },
  {
    slug: 'g6-silk-road',
    gradeLevel: 6,
    theme: 'History',
    title: 'Crossroads of the Ancient Silk Road',
    text: 'For over a thousand years, the Silk Road linked bustling markets from East Asia to the Mediterranean Sea. Caravans carried far more than silk and fragrant spices—travelers exchanged mathematics, astronomy, papermaking techniques, and stories that reshaped civilizations.',
    questions: [
      {
        question: 'Besides silk and spices, what else traveled along the ancient Silk Road?',
        choices: [
          'Mathematics, astronomy, papermaking, and stories',
          'Steam trains and airplanes',
          'Smartphones and satellites',
          'Icebergs and penguins',
        ],
        correctChoice: 'Mathematics, astronomy, papermaking, and stories',
        explanation: 'Insightful reading! Cultural and scientific ideas were among its greatest treasures.',
      },
      {
        question: 'Which two regions did the Silk Road connect?',
        choices: [
          'East Asia and the Mediterranean Sea',
          'Antarctica and Greenland',
          'Mars and Jupiter',
          'Alaska and Hawaii',
        ],
        correctChoice: 'East Asia and the Mediterranean Sea',
        explanation: 'Exact geography match!',
      },
    ],
  },
];

export const CURATED_MATH_CONCEPTS = [
  // Grade K
  {
    conceptTag: 'grade0_counting_ten_frames',
    title: 'Making 10 with Ten-Frames',
    gradeLevel: 0,
    subject: 'Math',
    summary: 'Count shiny counters inside a 10-frame to see how two small numbers team up to make 10!',
    detectedProblemSummary: 'Finding partner numbers that add up to 10 using a ten-frame.',
    twinProblem: {
      question: 'Maya placed 6 red apples inside her 10-frame. How many more green apples does she need to fill all 10 boxes?',
      visualModelText: '[🍎][🍎][🍎][🍎][🍎]\n[🍎][  ][  ][  ][  ]',
      choices: ['3', '4', '5', '6'],
      correctChoice: '4',
      celebrationExplanation: 'Hoo-hoo! 6 red apples plus 4 green apples fills all 10 boxes. 6 + 4 = 10!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Count the Filled Boxes', hintText: 'Count how many apples are already in the frame.', guidingQuestion: 'How many apples do you see?' },
      { stepNumber: 2, title: 'Spot the Empty Boxes', hintText: 'Now touch and count each empty box on the bottom row.', guidingQuestion: 'How many empty spaces are left?' },
      { stepNumber: 3, title: 'Check Your Sum', hintText: 'Count all 10 boxes together: 6 filled plus the empty spaces.', guidingQuestion: 'Does 6 + 4 equal 10?' },
    ],
    encouragement: 'Hoo-hoo! Ten-frames make counting to 10 super visual and fun!',
  },
  {
    conceptTag: 'grade0_shapes_sides',
    title: 'Counting Sides on 2D Shapes',
    gradeLevel: 0,
    subject: 'Math',
    summary: 'Discover triangles, squares, and rectangles by counting their straight sides and corners!',
    detectedProblemSummary: 'Identifying 2D shapes by counting straight sides and corners.',
    twinProblem: {
      question: 'Professor Owl drew a bright shape with 3 straight sides and 3 pointy corners. Which shape did he draw?',
      visualModelText: '    /\\\n   /  \\\n  /____\\',
      choices: ['Circle', 'Triangle', 'Square', 'Star'],
      correctChoice: 'Triangle',
      celebrationExplanation: 'Awesome shape spotting! A triangle always has 3 straight sides and 3 corners!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Count the Sides', hintText: 'Trace each straight line around the outside of the picture.', guidingQuestion: 'How many straight sides did you count?' },
      { stepNumber: 2, title: 'Remember "Tri"', hintText: '"Tri" means three—just like a tricycle has 3 wheels!', guidingQuestion: 'Which shape name starts with "Tri"?' },
      { stepNumber: 3, title: 'Check the Others', hintText: 'A circle has 0 straight sides and a square has 4 sides.', guidingQuestion: 'So which shape has 3 sides?' },
    ],
    encouragement: 'Shapes are hiding all around us—let’s count their sides!',
  },

  // Grade 1
  {
    conceptTag: 'grade1_addition_within_20',
    title: 'Make-a-Ten Addition Within 20',
    gradeLevel: 1,
    subject: 'Math',
    summary: 'Break a number apart to make a friendly 10 first, then add the rest in a snap!',
    detectedProblemSummary: 'Using the make-a-ten strategy to add two single-digit numbers.',
    twinProblem: {
      question: 'Use the Make-a-Ten trick to solve: 8 + 5 = ?',
      visualModelText: '8 + 2 = 10  -->  10 + 3 = ?',
      choices: ['11', '12', '13', '14'],
      correctChoice: '13',
      celebrationExplanation: 'Brilliant! 8 needs 2 to make 10, leaving 3 more—and 10 + 3 = 13!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Make a Friendly 10', hintText: 'Start at 8. How many more do you need to reach 10?', guidingQuestion: '8 + ? = 10' },
      { stepNumber: 2, title: 'Split the 5', hintText: 'If we borrow 2 from 5 to make 10, how much of 5 is left over?', guidingQuestion: '5 − 2 = ?' },
      { stepNumber: 3, title: 'Add to 10', hintText: 'Now combine 10 with the leftover 3.', guidingQuestion: 'What is 10 + 3?' },
    ],
    encouragement: 'Making 10 turns tricky addition into an easy mental trick!',
  },
  {
    conceptTag: 'grade1_telling_time_half_hour',
    title: 'Telling Time to the Hour & Half Hour',
    gradeLevel: 1,
    subject: 'Math',
    summary: 'Read analog clocks by watching the short hour hand and the long minute hand!',
    detectedProblemSummary: 'Reading hour and half-hour times on an analog clock.',
    twinProblem: {
      question: 'The short hour hand is halfway between 3 and 4, and the long minute hand points straight down at 6. What time is it?',
      visualModelText: 'Short hand: past 3  |  Long hand: on 6 (30 minutes)',
      choices: ['3:00', '3:30', '6:30', '4:30'],
      correctChoice: '3:30',
      celebrationExplanation: 'Tick-tock, awesome! Pointing to 6 means 30 minutes past the hour, so it is 3:30!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Check the Hour Hand', hintText: 'The short hand has passed 3, but has not reached 4 yet.', guidingQuestion: 'So what is the hour?' },
      { stepNumber: 2, title: 'Count by 5s to the 6', hintText: 'Every clock number is 5 minutes: 5, 10, 15, 20, 25, 30!', guidingQuestion: 'How many minutes is the 6?' },
      { stepNumber: 3, title: 'Put Them Together', hintText: 'Write the hour first, a colon, then the minutes.', guidingQuestion: 'What time do 3 and 30 make?' },
    ],
    encouragement: 'You are becoming a master clock reader!',
  },

  // Grade 2
  {
    conceptTag: 'grade2_two_digit_regrouping',
    title: 'Two-Digit Addition with Regrouping',
    gradeLevel: 2,
    subject: 'Math',
    summary: 'Add ones first, trade 10 ones for 1 ten when needed, and add the tens column!',
    detectedProblemSummary: 'Adding two-digit numbers by regrouping 10 ones into 1 ten.',
    twinProblem: {
      question: 'Leo collected 27 shiny stickers and Maya gave him 16 more. How many stickers does Leo have now?',
      visualModelText: '  27  (2 tens, 7 ones)\n+ 16  (1 ten,  6 ones)',
      choices: ['33', '41', '43', '313'],
      correctChoice: '43',
      celebrationExplanation: 'Super regrouping! 7 + 6 = 13 (3 ones + 1 new ten), and 20 + 10 + 10 = 40, making 43!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Add the Ones First', hintText: 'Look at the ones column: 7 + 6.', guidingQuestion: 'What is 7 + 6?' },
      { stepNumber: 2, title: 'Trade 10 Ones for 1 Ten', hintText: '13 has 1 ten and 3 ones. Carry that extra 1 ten over to the tens column!', guidingQuestion: 'Which digit stays in the ones place?' },
      { stepNumber: 3, title: 'Add All the Tens', hintText: 'Now add 2 tens + 1 ten + the 1 carried ten.', guidingQuestion: 'How many tens do you have in total?' },
    ],
    encouragement: 'Trading 10 ones for 1 ten is a math superpower!',
  },
  {
    conceptTag: 'grade2_counting_coins',
    title: 'Counting Quarters, Dimes & Nickels',
    gradeLevel: 2,
    subject: 'Math',
    summary: 'Start with the biggest coin value first and skip-count up to find the total cents!',
    detectedProblemSummary: 'Finding the total value of a mixed group of US coins.',
    twinProblem: {
      question: 'Sam has 1 quarter (25¢), 2 dimes (10¢ each), and 1 nickel (5¢). How many cents does Sam have in all?',
      visualModelText: '[25¢]  +  [10¢] [10¢]  +  [5¢]',
      choices: ['40¢', '45¢', '50¢', '55¢'],
      correctChoice: '50¢',
      celebrationExplanation: 'Ka-ching! 25 + 10 = 35, 35 + 10 = 45, and 45 + 5 = 50¢!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Start with the Quarter', hintText: 'A quarter is worth 25 cents.', guidingQuestion: 'What do we get when we add the first dime (10¢) to 25¢?' },
      { stepNumber: 2, title: 'Add the Second Dime', hintText: 'Count up 10 more from 35¢.', guidingQuestion: 'What is 35¢ + 10¢?' },
      { stepNumber: 3, title: 'Finish with the Nickel', hintText: 'Now add 5¢ to 45¢.', guidingQuestion: 'What is the grand total?' },
    ],
    encouragement: 'Always count from the biggest coin down to the smallest!',
  },

  // Grade 3 (matches existing seeded tags!)
  {
    conceptTag: 'grade3_multiplication_arrays',
    title: 'Multiplication Using Equal Rows & Arrays',
    gradeLevel: 3,
    subject: 'Math',
    summary: 'Visualize multiplication as equal rows and columns using neat arrays of dots or stars.',
    detectedProblemSummary: 'Using equal rows and columns (arrays) to solve multiplication.',
    twinProblem: {
      question: 'Professor Owl arranged shiny acorns in 4 equal rows with 5 acorns in each row. How many acorns are there in total?',
      visualModelText: '🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰',
      choices: ['15', '20', '24', '9'],
      correctChoice: '20',
      celebrationExplanation: 'Spot on! 4 rows of 5 acorns skip-count to 5, 10, 15, 20. So 4 × 5 = 20!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Count One Row First', hintText: 'Look across the very top row of acorns.', guidingQuestion: 'How many acorns do you see in just 1 row?' },
      { stepNumber: 2, title: 'Count the Equal Rows', hintText: 'Now count how many rows are stacked going down.', guidingQuestion: 'How many equal groups of 5 do we have?' },
      { stepNumber: 3, title: 'Skip-Count by 5s', hintText: 'Count by 5s once for every row: 5, 10, 15...', guidingQuestion: 'What number do you land on after the 4th row?' },
    ],
    encouragement: 'Hoo-hoo! Arrays turn multiplication into an easy picture you can count!',
  },
  {
    conceptTag: 'grade3_equivalent_fractions',
    title: 'Finding Equivalent Fractions with Fraction Bars',
    gradeLevel: 3,
    subject: 'Math',
    summary: 'See how different fractions like 1/2 and 2/4 cover the exact same amount of a whole.',
    detectedProblemSummary: 'Recognizing equivalent fractions that cover the same part of a whole.',
    twinProblem: {
      question: 'Maya cut a fruit bar into 2 equal pieces and ate 1 piece (1/2). Leo cut an identical bar into 6 equal pieces. How many pieces must Leo eat to match Maya?',
      visualModelText: 'Maya: [ ██████ |        ]  (1/2)\nLeo:  [ ██|██|██ |  |  |  ]  (?/6)',
      choices: ['2/6', '3/6', '4/6', '1/6'],
      correctChoice: '3/6',
      celebrationExplanation: 'Fantastic fraction thinking! 3 out of 6 pieces is half the bar, so 1/2 = 3/6!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Find the Halfway Mark', hintText: 'Look at the middle line on Maya’s bar showing 1/2.', guidingQuestion: 'Where does that exact same halfway line land on Leo’s 6-piece bar?' },
      { stepNumber: 2, title: 'Split 6 Into Two Equal Halves', hintText: 'Half of 6 equal pieces means both sides have the same number of pieces.', guidingQuestion: 'What number plus itself equals 6?' },
      { stepNumber: 3, title: 'Check With Multiplication', hintText: 'To change the denominator from 2 to 6, we multiplied by 3.', guidingQuestion: 'If we also multiply the numerator 1 by 3, what fraction do we get?' },
    ],
    encouragement: 'You are a fraction detective! Try lining them up on the Fraction Bars tool below!',
  },

  // Grade 4
  {
    conceptTag: 'grade4_area_and_perimeter',
    title: 'Area vs. Perimeter of Rectangles',
    gradeLevel: 4,
    subject: 'Math',
    summary: 'Perimeter measures the fence around the outside; Area measures the square tiles covering the inside!',
    detectedProblemSummary: 'Calculating the area and perimeter of a rectangular garden.',
    twinProblem: {
      question: 'A rectangular vegetable garden is 7 meters long and 4 meters wide. What is the AREA of the garden?',
      visualModelText: '    7 m\n  +-------+\n4 |  ???  | 4 m\n  +-------+',
      choices: ['11 sq m', '22 sq m', '28 sq m', '32 sq m'],
      correctChoice: '28 sq m',
      celebrationExplanation: 'Awesome! Area = Length × Width, and 7 × 4 = 28 square meters!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Area Means Inside Space', hintText: 'Perimeter adds all 4 sides around the edge, while Area multiplies length × width.', guidingQuestion: 'Which operation finds Area?' },
      { stepNumber: 2, title: 'Set Up the Equation', hintText: 'Plug in length = 7 and width = 4.', guidingQuestion: 'What is 7 × 4?' },
      { stepNumber: 3, title: 'Check the Units', hintText: 'Area is always measured in square units (sq m).', guidingQuestion: 'Which choice matches 28 sq m?' },
    ],
    encouragement: 'Remember: Perimeter is the rim, Area fills the inside!',
  },
  {
    conceptTag: 'grade4_multi_digit_multiplication',
    title: 'Box Method (Area Model) Multiplication',
    gradeLevel: 4,
    subject: 'Math',
    summary: 'Break big numbers into friendly tens and ones boxes, multiply each part, and add them up!',
    detectedProblemSummary: 'Multiplying a two-digit number by a one-digit number using partial products.',
    twinProblem: {
      question: 'Use partial products to solve: 24 × 3 = ?',
      visualModelText: '(20 × 3)  +  (4 × 3)  =  ?',
      choices: ['64', '72', '82', '612'],
      correctChoice: '72',
      celebrationExplanation: 'Spot on! 20 × 3 = 60 and 4 × 3 = 12, and 60 + 12 = 72!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Break 24 Apart', hintText: 'Split 24 into 20 and 4.', guidingQuestion: 'What is 20 × 3?' },
      { stepNumber: 2, title: 'Multiply the Ones', hintText: 'Now multiply the remaining 4 by 3.', guidingQuestion: 'What is 4 × 3?' },
      { stepNumber: 3, title: 'Add Both Parts', hintText: 'Combine your two partial products: 60 + 12.', guidingQuestion: 'What total do you get?' },
    ],
    encouragement: 'Splitting big numbers into tens and ones makes multiplying a breeze!',
  },

  // Grade 5
  {
    conceptTag: 'grade5_adding_unlike_fractions',
    title: 'Adding Fractions with Unlike Denominators',
    gradeLevel: 5,
    subject: 'Math',
    summary: 'Find a common denominator first so both fractions use equal-sized pieces before adding!',
    detectedProblemSummary: 'Adding two fractions with different denominators by finding a common denominator.',
    twinProblem: {
      question: 'Elena drank 1/2 cup of juice at breakfast and 1/4 cup after soccer. How much juice did she drink in total?',
      visualModelText: '1/2 + 1/4  -->  2/4 + 1/4 = ?',
      choices: ['2/6', '3/4', '2/4', '3/6'],
      correctChoice: '3/4',
      celebrationExplanation: 'Brilliant! Since 1/2 = 2/4, adding 2/4 + 1/4 gives 3/4 cup!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Make the Pieces Match', hintText: 'We cannot add halves and fourths until they share the same bottom number.', guidingQuestion: 'How many fourths equal 1/2?' },
      { stepNumber: 2, title: 'Add Only the Numerators', hintText: 'Once both fractions are in fourths (2/4 + 1/4), add the top numbers.', guidingQuestion: 'What is 2 + 1?' },
      { stepNumber: 3, title: 'Keep the Denominator', hintText: 'The size of each piece stays fourths.', guidingQuestion: 'So what is the final fraction?' },
    ],
    encouragement: 'Equal-sized pieces first, then add the numerators!',
  },
  {
    conceptTag: 'grade5_decimals_place_value',
    title: 'Adding & Comparing Decimals',
    gradeLevel: 5,
    subject: 'Math',
    summary: 'Line up the decimal points vertically so tenths add to tenths and hundredths add to hundredths!',
    detectedProblemSummary: 'Aligning decimal points to add decimal numbers accurately.',
    twinProblem: {
      question: 'A toy rocket costs $3.45 and a sticker pack costs $1.30. What is the total cost?',
      visualModelText: '  3.45\n+ 1.30\n------',
      choices: ['$4.65', '$4.75', '$5.75', '$4.15'],
      correctChoice: '$4.75',
      celebrationExplanation: 'Exact change! 0.45 + 0.30 = 0.75 and 3 + 1 = 4, totaling $4.75!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Line Up the Dots', hintText: 'Keep the decimal points stacked straight on top of each other.', guidingQuestion: 'In the hundredths column, what is 5 + 0?' },
      { stepNumber: 2, title: 'Add the Tenths', hintText: 'Look right after the decimal point: 4 tenths + 3 tenths.', guidingQuestion: 'What is 4 + 3?' },
      { stepNumber: 3, title: 'Add the Whole Dollars', hintText: 'Finally add 3 + 1.', guidingQuestion: 'What total do you get?' },
    ],
    encouragement: 'Line up those decimal dots and every place value clicks into place!',
  },

  // Grade 6
  {
    conceptTag: 'grade6_ratios_and_unit_rates',
    title: 'Ratios & Unit Rates',
    gradeLevel: 6,
    subject: 'Math',
    summary: 'Compare two quantities with ratios and divide to find the unit rate for just 1 item!',
    detectedProblemSummary: 'Using equivalent ratios and unit rates to solve a real-world rate problem.',
    twinProblem: {
      question: 'A bakery packs 18 muffins equally into 3 boxes. At this exact rate, how many muffins fit in 5 boxes?',
      visualModelText: '18 muffins / 3 boxes  =  ? muffins per 1 box',
      choices: ['24', '28', '30', '36'],
      correctChoice: '30',
      celebrationExplanation: 'Super ratio reasoning! 18 ÷ 3 = 6 muffins per box, and 6 × 5 = 30 muffins!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Find the Unit Rate First', hintText: 'Divide 18 muffins by 3 boxes to see how many fit in 1 box.', guidingQuestion: 'What is 18 ÷ 3?' },
      { stepNumber: 2, title: 'Scale Up to 5 Boxes', hintText: 'Now multiply your unit rate (6 muffins per box) by 5 boxes.', guidingQuestion: 'What is 6 × 5?' },
      { stepNumber: 3, title: 'Reasonableness Check', hintText: '5 boxes is more than 3 boxes, so the answer must be larger than 18.', guidingQuestion: 'Does 30 muffins make sense?' },
    ],
    encouragement: 'Finding the rate for 1 unlocks any ratio problem!',
  },
  {
    conceptTag: 'grade6_one_step_equations',
    title: 'Solving One-Step Algebra Equations',
    gradeLevel: 6,
    subject: 'Math',
    summary: 'Keep the equation balanced like a scale by using the inverse (opposite) operation on both sides!',
    detectedProblemSummary: 'Isolating a variable x in a one-step algebraic equation.',
    twinProblem: {
      question: 'Solve for x:   x + 9 = 23',
      visualModelText: 'x + 9  =  23\n  − 9     − 9',
      choices: ['12', '14', '15', '32'],
      correctChoice: '14',
      celebrationExplanation: 'Algebra pro! Subtracting 9 from both sides gives x = 23 − 9 = 14, and 14 + 9 = 23!',
    },
    socraticHints: [
      { stepNumber: 1, title: 'Pick the Opposite Operation', hintText: '9 is being added to x. What is the opposite of adding 9?', guidingQuestion: 'Should we add 9 or subtract 9 from both sides?' },
      { stepNumber: 2, title: 'Keep Both Sides Balanced', hintText: 'Subtract 9 from the left side (leaving x) and also from 23.', guidingQuestion: 'What is 23 − 9?' },
      { stepNumber: 3, title: 'Plug Back In to Check', hintText: 'Replace x with your answer and check if x + 9 really equals 23.', guidingQuestion: 'Does 14 + 9 = 23?' },
    ],
    encouragement: 'Whatever you do to one side of the equation, do to the other!',
  },
];

export const CONCEPT_PRACTICE_PRESETS = Object.fromEntries(
  CURATED_MATH_CONCEPTS.map((c) => [
    c.conceptTag,
    {
      detectedProblemSummary: c.detectedProblemSummary,
      twinProblem: c.twinProblem,
      socraticHints: c.socraticHints,
      encouragement: c.encouragement,
    },
  ])
);

function buildDefaultStoryboard(concept) {
  return [
    {
      sceneNumber: 1,
      clipKey: 'owl_intro_whiteboard',
      flowPrompt: `@TutorOwl waves happily beside @WhiteboardStyle displaying "${concept.title}".`,
      narration: `Hoo-hoo! Let us explore ${concept.title}! ${concept.summary}`,
      onScreenText: concept.title.slice(0, 38),
    },
    {
      sceneNumber: 2,
      clipKey: 'whiteboard_step_demo',
      flowPrompt: `@WhiteboardStyle shows a step-by-step visual diagram for "${concept.title}" while @TutorOwl points clearly.`,
      narration: concept.socraticHints[0]?.hintText
        ? `${concept.socraticHints[0].hintText} ${concept.socraticHints[1]?.hintText || ''}`
        : concept.summary,
      onScreenText: concept.twinProblem.visualModelText.split('\n')[0].slice(0, 38),
    },
    {
      sceneNumber: 3,
      clipKey: 'owl_celebrate_recap',
      flowPrompt: `@TutorOwl gives a joyful wing high-five next to @WhiteboardStyle with a shining gold star.`,
      narration: `${concept.encouragement} Now try solving the Twin Problem on your screen!`,
      onScreenText: 'Great Job! You Got This!',
    },
  ];
}

/**
 * Idempotently seeds all 28 curated K-6 stories into reading_passages
 * and all 14 curated K-6 math concepts into concept_library.
 */
export async function seedK6Content(connection) {
  for (const story of CURATED_STORIES) {
    await connection.query(
      `INSERT INTO reading_passages (
        slug, parent_id, grade_level, theme, title, passage_text, comprehension_json
      ) VALUES (?, NULL, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        grade_level = VALUES(grade_level),
        theme = VALUES(theme),
        title = VALUES(title),
        passage_text = VALUES(passage_text),
        comprehension_json = VALUES(comprehension_json)`,
      [
        story.slug,
        story.gradeLevel,
        story.theme,
        story.title,
        story.text,
        JSON.stringify(story.questions),
      ]
    );
  }

  for (const concept of CURATED_MATH_CONCEPTS) {
    await connection.query(
      `INSERT INTO concept_library (
        concept_tag, title, grade_level, subject, summary,
        video_status, video_url, duration_seconds, storyboard_json
      ) VALUES (?, ?, ?, ?, ?, 'ready', ?, 24.00, ?)
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        grade_level = VALUES(grade_level),
        summary = VALUES(summary)`,
      [
        concept.conceptTag,
        concept.title,
        concept.gradeLevel,
        concept.subject,
        concept.summary,
        `/videos/${concept.conceptTag}.mp4`,
        JSON.stringify(buildDefaultStoryboard(concept)),
      ]
    );
  }

  console.log(
    `📚 Seeded ${CURATED_STORIES.length} K–6 reading stories (4/grade) & ${CURATED_MATH_CONCEPTS.length} K–6 math concepts (2/grade)!`
  );
}
