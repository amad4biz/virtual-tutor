/**
 * Curated K-6 Content Library Seeder
 * - 28 engaging Reading Passages (4 per grade K..6) with 2 comprehension questions each
 * - 140 K-6 Math Concepts (20 per grade K..6) with illustrated 3-slide storyboards & 3-problem practice sets
 */

import pool from '../config/mysql.js';
import { CURATED_STORY_EXTRA_QUESTIONS } from '../data/curatedStoryExtraQuestions.js';
import {
  CONCEPT_PRACTICE_PRESETS,
  CURATED_MATH_CONCEPTS,
  getStoryboardForConcept,
} from '../data/mathConcepts.js';

export { CONCEPT_PRACTICE_PRESETS, CURATED_MATH_CONCEPTS };

const RAW_CURATED_STORIES = [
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
    text: 'When the ocean waves retreat at low tide, rocky pools along the coast reveal miniature underwater worlds. Bright orange sea stars cling tightly to smooth stones using hundreds of tiny tube feet so crashing surf cannot wash them away. Beneath ribbons of swaying green seaweed, clever hermit crabs scuttle sideways, searching for larger empty shells to turn into new homes. Near the sunlit surface, pale green sea anemones wave their soft tentacles to trap drifting snacks, then fold into jelly-like domes whenever a shadow passes overhead. Exploring a tide pool gently—looking closely without disturbing its fragile residents—shows how remarkably ocean animals adapt to surviving between sea and shore.',
    questions: [
      {
        question: 'When do the rocky tide pools reveal their tiny worlds?',
        choices: ['At low tide when waves retreat', 'During a winter snowstorm', 'Only at midnight', 'On top of a prairie'],
        correctChoice: 'At low tide when waves retreat',
        explanation: 'Great science reading! Low tide lets the rocky pools appear.',
      },
      {
        question: 'How do orange sea stars stay anchored to smooth stones in crashing surf?',
        choices: [
          'By clinging tightly with hundreds of tiny tube feet',
          'By tying seaweed around their arms',
          'By burrowing deep into dry sand',
          'By swimming far out to open water',
        ],
        correctChoice: 'By clinging tightly with hundreds of tiny tube feet',
        explanation: 'Spot on! Their tiny tube feet act like suction cups against strong waves.',
      },
      {
        question: 'What do sea anemones do whenever a shadow passes overhead?',
        choices: [
          'They fold into jelly-like domes for protection',
          'They leap onto nearby dry rocks',
          'They trade shells with hermit crabs',
          'They glow bright purple in the sun',
        ],
        correctChoice: 'They fold into jelly-like domes for protection',
        explanation: 'Awesome close reading! Pulling their tentacles inward keeps them safe.',
      },
    ],
  },
  {
    slug: 'g4-volcano-lab',
    gradeLevel: 4,
    theme: 'Science',
    title: 'The Great Science Fair Volcano',
    text: 'For two whole afternoons, Noah and Priya sculpted a jagged mountain from strips of newspaper and flour paste, carefully shaping rocky ridges along its steep slopes. Once the papier-mache dried hard, they painted dark basalt cliffs, mossy foothills, and a hidden plastic bottle tucked inside the summit crater. On the morning of the school science fair, curious fourth graders crowded around their display table. Priya measured three spoonfuls of baking soda and a squirt of red dish soap into the crater while Noah lifted a pitcher of warm vinegar. The instant the liquids met, foamy orange lava fizzed dramatically over the rim and raced down every painted trail, demonstrating a real chemical reaction that releases carbon dioxide gas!',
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
        choices: ['Papier-mache made from newspaper and flour paste', 'Solid marble blocks', 'Plastic building bricks', 'Wet beach sand'],
        correctChoice: 'Papier-mache made from newspaper and flour paste',
        explanation: 'Great detail! They layered newspaper strips and flour paste until it dried hard.',
      },
      {
        question: 'What invisible gas caused the bubbly eruption to overflow the crater?',
        choices: ['Carbon dioxide gas', 'Liquid nitrogen', 'Pure gold vapor', 'Frozen steam'],
        correctChoice: 'Carbon dioxide gas',
        explanation: 'Sharp science insight! The chemical reaction released carbon dioxide bubbles.',
      },
    ],
  },
  {
    slug: 'g4-monarch-journey',
    gradeLevel: 4,
    theme: 'Animals',
    title: 'Wings Across the Continent',
    text: 'Every autumn, as cool breezes sweep across North America, millions of delicate orange-and-black monarch butterflies begin one of the most astonishing migrations on Earth. Weighing less than a single paper clip, each butterfly flutters up to three thousand miles southward without ever having made the trip before. Scientists discovered that monarchs rely on an internal sun compass in their antennae, along with Earth’s invisible magnetic pull, to stay on course even on cloudy days. Along the way, they pause in wildflower meadows to sip sweet nectar that fuels their wings. By November, whole clusters arrive in the sheltered fir forests of central Mexico, blanketing the branches like living autumn leaves until spring returns.',
    questions: [
      {
        question: 'How do monarch butterflies find their way south each autumn?',
        choices: [
          'Using a sun compass in their antennae and Earth’s magnetic pull',
          'Following highway road signs',
          'Swimming along ocean currents',
          'Riding on migrating whales',
        ],
        correctChoice: 'Using a sun compass in their antennae and Earth’s magnetic pull',
        explanation: 'Incredible nature fact! Monarchs combine sunlight and Earth’s magnetic field.',
      },
      {
        question: 'Where do the monarchs shelter during the winter months?',
        choices: [
          'Sheltered fir forests in central Mexico',
          'Frozen glaciers in Antarctica',
          'Underground desert caves',
          'Busy city rooftops',
        ],
        correctChoice: 'Sheltered fir forests in central Mexico',
        explanation: 'Spot on! They gather by the millions in Mexico’s mountain fir forests.',
      },
      {
        question: 'What gives the butterflies energy to keep flying thousands of miles?',
        choices: [
          'Sweet nectar from wildflower meadows along the route',
          'Crumbs left on park benches',
          'Salty droplets from ocean waves',
          'Tree bark chewed in winter',
        ],
        correctChoice: 'Sweet nectar from wildflower meadows along the route',
        explanation: 'Great detail! Wildflower nectar provides vital fuel for their journey.',
      },
    ],
  },
  {
    slug: 'g4-solar-oven',
    gradeLevel: 4,
    theme: 'Adventure',
    title: 'Cooking S’mores with Sunlight',
    text: 'On a blazing July afternoon, Sofia decided to test whether she could bake an afternoon snack using nothing but sunshine. First, she cut a wide flap in the lid of a clean cardboard pizza box and covered the inside of the flap with smooth, shiny aluminum foil to bounce sunlight downward. Next, she taped clear plastic wrap tightly across the opening to create a transparent window, and lined the bottom of the box with black construction paper to absorb extra warmth. After placing graham crackers, chocolate squares, and puffy marshmallows inside, Sofia aimed the foil reflector directly toward the afternoon sun. Within twenty minutes, trapped solar heat melted the treats into gooey campfire s’mores—without striking a single match!',
    questions: [
      {
        question: 'Why did Sofia line the pizza box flap with shiny aluminum foil?',
        choices: [
          'To reflect sunlight into the box and build up heat',
          'To keep the box waterproof in the pool',
          'To make the box heavier in the wind',
          'To freeze the marshmallows solid',
        ],
        correctChoice: 'To reflect sunlight into the box and build up heat',
        explanation: 'Smart solar engineering! Shiny foil reflects sunlight while plastic wrap traps warmth.',
      },
      {
        question: 'Why did Sofia place black construction paper at the bottom of the oven?',
        choices: [
          'Dark surfaces absorb extra warmth from sunlight',
          'To hide the graham crackers from birds',
          'To cool the chocolate down quickly',
          'To keep the foil from shining',
        ],
        correctChoice: 'Dark surfaces absorb extra warmth from sunlight',
        explanation: 'Awesome physics! Dark colors absorb more light energy and convert it into heat.',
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
    text: 'After the summer sun dipped beneath the neighborhood rooftops, Elena carried her grandfather’s polished brass telescope out onto the flat wooden deck. She checked her laminated star chart, aligned the slender finder scope with a steady golden point low in the southern sky, and turned the focusing knob a millimeter at a time. Suddenly, a blurry speck sharpened into the unmistakable globe of Saturn! Its wide, icy rings shimmered like silver dust suspended across dark velvet, while a tiny pinpoint beside the planet revealed Titan, Saturn’s largest moon. Elena sketched the tilted rings carefully in her observation notebook, marveling that the starlight reaching her eye had traveled across hundreds of millions of miles of silent space just to greet her on a clear Friday night.',
    questions: [
      {
        question: 'Which planet floated into crisp focus for Elena?',
        choices: ['Saturn', 'Mars', 'Mercury', 'Neptune'],
        correctChoice: 'Saturn',
        explanation: 'Awesome! Elena focused the brass telescope right on Saturn.',
      },
      {
        question: 'What was the tiny pinpoint of light Elena spotted beside Saturn?',
        choices: ['Titan, Saturn’s largest moon', 'A passing airplane', 'A glowing firefly', 'The planet Venus'],
        correctChoice: 'Titan, Saturn’s largest moon',
        explanation: 'Sharp observation! Through a telescope, Titan appears as a faint dot near Saturn.',
      },
      {
        question: 'Why did Elena record a sketch in her observation notebook?',
        choices: [
          'To document the tilted rings and details she observed like a real astronomer',
          'To sell the telescope at a yard sale',
          'Because her star chart was missing',
          'To measure how loud the crickets were',
        ],
        correctChoice: 'To document the tilted rings and details she observed like a real astronomer',
        explanation: 'Great inference! Astronomers sketch and log observations to track changes over time.',
      },
    ],
  },
  {
    slug: 'g5-coral-architects',
    gradeLevel: 5,
    theme: 'Nature',
    title: 'Tiny Architects of the Coral Reef',
    text: 'When snorkelers glide over a tropical coral reef, the sprawling ridges of pink, turquoise, and gold can look like giant underwater boulders or colorful plants. Yet those towering structures are actually engineered by millions of minuscule, soft-bodied animals called coral polyps. Each polyp is no wider than a pencil eraser, but together they draw dissolved calcium from seawater and slowly secrete sturdy limestone skeletons. Over hundreds and thousands of years, layer upon layer of limestone forms sprawling reefs that cover less than one percent of the ocean floor—while sheltering nearly a quarter of all marine species! Clownfish, sea turtles, parrotfish, and tiny shrimp all depend on these living neighborhoods, which is why marine biologists work hard to protect reefs from warming water and pollution.',
    questions: [
      {
        question: 'What are the tiny animals that build coral reefs called?',
        choices: ['Coral polyps', 'Barnacles', 'Plankton', 'Squids'],
        correctChoice: 'Coral polyps',
        explanation: 'Great vocabulary! Millions of tiny polyps construct coral reefs.',
      },
      {
        question: 'How do coral polyps construct the hard structure of a reef?',
        choices: [
          'They draw calcium from seawater and secrete limestone skeletons over centuries',
          'They glue seashells together with seaweed',
          'They carve tunnels into volcanic lava',
          'They stack driftwood washed down rivers',
        ],
        correctChoice: 'They draw calcium from seawater and secrete limestone skeletons over centuries',
        explanation: 'Exact science detail! Limestone skeletons accumulate slowly over long periods.',
      },
      {
        question: 'Why are coral reefs considered so vital to ocean life despite covering under 1% of the seafloor?',
        choices: [
          'They provide shelter and food for nearly a quarter of all marine species',
          'They freeze tropical water during summer storms',
          'They block all sunlight from reaching shallow bays',
          'They produce fresh drinking water for whales',
        ],
        correctChoice: 'They provide shelter and food for nearly a quarter of all marine species',
        explanation: 'Spot on! Coral reefs are among the most biodiverse ecosystems on Earth.',
      },
    ],
  },
  {
    slug: 'g5-printing-press',
    gradeLevel: 5,
    theme: 'History',
    title: 'The Invention That Spread Books Everywhere',
    text: 'Before the 1440s, owning even a single book was a luxury reserved for kings, scholars, and wealthy monasteries. Every page had to be lettered painstakingly by hand with quill pens, meaning one volume could take a skilled scribe months—or even a full year—to finish. That changed forever in Mainz, Germany, when goldsmith Johannes Gutenberg combined reusable metal letter blocks, oil-based ink, and a sturdy wooden screw press. Instead of carving an entire page out of one woodblock, printers could arrange individual metal letters in a tray, roll ink across them, and stamp hundreds of crisp, identical pages in a single day. As book prices plummeted, literacy blossomed across towns and villages, allowing everyday families, scientists, and curious students to share discoveries across entire continents.',
    questions: [
      {
        question: 'Why were books rare and expensive before the 1440s?',
        choices: [
          'Every page had to be copied painstakingly by hand, taking months per book',
          'No one knew how to make ink or paper',
          'Libraries were outlawed in every country',
          'People only carved stories on clay bricks',
        ],
        correctChoice: 'Every page had to be copied painstakingly by hand, taking months per book',
        explanation: 'Correct! Hand-copying made every book take months to produce.',
      },
      {
        question: 'What made Gutenberg’s movable metal type so much faster than carved woodblocks?',
        choices: [
          'Individual metal letters could be rearranged and reused to print any page quickly',
          'The press ran on high-voltage electricity',
          'It translated languages automatically',
          'It printed only one giant word per sheet',
        ],
        correctChoice: 'Individual metal letters could be rearranged and reused to print any page quickly',
        explanation: 'Great historical cause-and-effect thinking!',
      },
      {
        question: 'What major change happened after book prices plummeted?',
        choices: [
          'Literacy grew and ordinary families and scientists could share knowledge widely',
          'People stopped writing letters to friends',
          'Scribes invented the first steamship',
          'Schools closed because everyone knew everything',
        ],
        correctChoice: 'Literacy grew and ordinary families and scientists could share knowledge widely',
        explanation: 'Spot on! Affordable books sparked a huge leap in learning and discovery.',
      },
    ],
  },
  {
    slug: 'g5-bridge-engineers',
    gradeLevel: 5,
    theme: 'Science',
    title: 'Why Triangles Make Bridges Strong',
    text: 'During Friday’s fifth-grade engineering challenge, teams had thirty minutes to span a twelve-inch gap between two desks using only wooden craft sticks and white glue. Marcus first built a neat row of open squares, proud of how clean his design looked. Yet the moment he balanced three hardcover dictionaries across the middle, the squares leaned sideways like dominoes and collapsed! Instead of giving up, Marcus studied photos of real steel railroad bridges on the whiteboard and spotted a pattern: every sturdy span was packed with linked triangles. Because a triangle’s three sides lock its angles in place, pushing down on one corner spreads the force evenly through the entire frame. When Marcus glued diagonal braces across each square to create a truss bridge, his redesigned span held twelve heavy textbooks without even a creak!',
    questions: [
      {
        question: 'What geometric shape gave Marcus’s redesigned bridge its remarkable strength?',
        choices: ['Triangles', 'Circles', 'Ovals', 'Open squares'],
        correctChoice: 'Triangles',
        explanation: 'Spot on! Triangles lock their angles and distribute weight evenly.',
      },
      {
        question: 'Why did Marcus’s first square-frame bridge collapse under three dictionaries?',
        choices: [
          'Open squares can lean sideways when weight pushes down on them',
          'The desks were placed too close together',
          'Craft sticks cannot hold any weight at all',
          'He forgot to use any glue on the corners',
        ],
        correctChoice: 'Open squares can lean sideways when weight pushes down on them',
        explanation: 'Great structural engineering observation!',
      },
      {
        question: 'How did Marcus transform his wobbly squares into a strong truss bridge?',
        choices: [
          'He glued diagonal braces across each square to form linked triangles',
          'He soaked the wooden sticks in cold water overnight',
          'He painted the bridge silver to look like steel',
          'He stacked the dictionaries underneath the desks',
        ],
        correctChoice: 'He glued diagonal braces across each square to form linked triangles',
        explanation: 'Awesome engineering fix—one diagonal brace turns a wobbly square into two rigid triangles!',
      },
    ],
  },

  // ==================== GRADE 6 ====================
  {
    slug: 'g6-renewable-wind',
    gradeLevel: 6,
    theme: 'Science',
    title: 'Harvesting the Prairie Wind',
    text: 'Across the wide, sunlit expanse of the Great Plains, rows of sleek white wind turbines rise more than two hundred feet above the waving prairie grass. Even on calm-feeling afternoons, steady air currents sweep across the open flatlands and push against each turbine’s sculpted aerodynamic blades—shaped much like the wings of an airplane. As the rotor turns, a gearbox inside the elevated housing accelerates the motion to spin an electrical generator, transforming invisible kinetic energy from moving air into clean electricity without burning fossil fuels or releasing smoke. Underground cables gather power from dozens of neighboring turbines and carry it to substations that light homes, schools, and farms miles away. Because farmers can still graze cattle and grow crops right up to the base of each tower, wind farms allow rural communities to harvest both food and renewable energy from the very same land.',
    questions: [
      {
        question: 'What form of energy do wind turbines capture and convert into electricity?',
        choices: [
          'Kinetic energy from moving air currents',
          'Heat from deep underground magma',
          'Chemical energy from burning coal',
          'Magnetic pull from ocean tides',
        ],
        correctChoice: 'Kinetic energy from moving air currents',
        explanation: 'Exact match! Rotating blades capture kinetic energy from moving air.',
      },
      {
        question: 'What part inside the turbine’s housing speeds up the spin to drive the generator?',
        choices: ['A gearbox', 'A solar reflector', 'A steam boiler', 'A wooden rudder'],
        correctChoice: 'A gearbox',
        explanation: 'Great technical reading! The gearbox accelerates the rotor’s motion for the generator.',
      },
      {
        question: 'How do wind farms benefit rural farming communities beyond producing clean power?',
        choices: [
          'Farmers can continue grazing cattle and growing crops right up to the tower bases',
          'The turbines water crops automatically every morning',
          'They turn prairie soil into sandy beaches',
          'They block winter snowstorms completely',
        ],
        correctChoice: 'Farmers can continue grazing cattle and growing crops right up to the tower bases',
        explanation: 'Thoughtful comprehension! Land around turbines remains productive for agriculture.',
      },
    ],
  },
  {
    slug: 'g6-deep-bioluminescence',
    gradeLevel: 6,
    theme: 'Nature',
    title: 'Living Lanterns of the Midnight Zone',
    text: 'More than three thousand feet beneath the sunlit surface of the ocean begins the bathypelagic—or midnight—zone, a frigid world under crushing water pressure where not a single ray of sunlight ever penetrates. To survive in permanent darkness, an estimated three-quarters of deep-sea animals rely on bioluminescence, a remarkable chemical reaction inside specialized cells that produces cool blue-green light without generating heat. Different species use this living light in surprisingly clever ways. A female anglerfish dangles a glowing lure just above her jaws to attract curious prey, while certain deep-sea squid release dazzling clouds of luminous ink to startle predators and slip away unseen. Even tiny drifting shrimp flash bright patterns along their bellies to match faint light from above, camouflaging their silhouettes. Studying these glowing ocean dwellers has also inspired scientists to design safer medical imaging tools on land.',
    questions: [
      {
        question: 'What produces the cool blue-green glow inside deep-sea creatures?',
        choices: [
          'Bioluminescence, a heat-free chemical reaction inside specialized cells',
          'Reflected moonlight bouncing off icebergs',
          'Underwater volcanic spotlights',
          'Electric cables stretched across the seafloor',
        ],
        correctChoice: 'Bioluminescence, a heat-free chemical reaction inside specialized cells',
        explanation: 'Sharp science reading! Bioluminescence creates living light without wasting energy as heat.',
      },
      {
        question: 'How does a deep-sea squid use bioluminescence to escape danger?',
        choices: [
          'By releasing a cloud of glowing ink to startle predators while it slips away',
          'By swimming all the way up onto dry beaches',
          'By heating the surrounding seawater to boiling',
          'By building a coral wall around its burrow',
        ],
        correctChoice: 'By releasing a cloud of glowing ink to startle predators while it slips away',
        explanation: 'Awesome detail! Luminous ink creates a bright distraction in pitch-black water.',
      },
      {
        question: 'Why is studying bioluminescent ocean creatures useful to people on land?',
        choices: [
          'It has inspired scientists to develop safer medical imaging tools',
          'It replaces all streetlamps in major cities',
          'It melts glaciers faster in winter',
          'It helps airplanes fly without wings',
        ],
        correctChoice: 'It has inspired scientists to develop safer medical imaging tools',
        explanation: 'Great real-world connection! Nature’s chemistry often inspires modern medicine.',
      },
    ],
  },
  {
    slug: 'g6-mars-rover',
    gradeLevel: 6,
    theme: 'Space',
    title: 'Driving a Rover Millions of Miles Away',
    text: 'Steering a six-wheeled robotic laboratory across the dusty craters of Mars is nothing like driving a remote-control car across a living room floor. Because Earth and Mars orbit the Sun at different speeds, the distance between them stretches up to hundreds of millions of miles, meaning radio signals traveling at the speed of light still take anywhere from four to twenty-two minutes to arrive one way. If an engineer tried to steer with a live joystick, the rover could tumble into a steep trench long before the stop signal ever reached it! Instead, mission planners study crisp 3D stereo photographs sent back each Martian evening, carefully map out the next day’s route, and beam up a tested bundle of commands. Once those instructions arrive, the rover’s onboard hazard-avoidance software takes over—autonomously dodging jagged boulders, drilling pencil-sized rock cores, and searching ancient dry riverbeds for clues about Mars’s watery past.',
    questions: [
      {
        question: 'Why can’t mission engineers steer a Mars rover using a live joystick?',
        choices: [
          'Radio signals take 4 to 22 minutes each way, making real-time steering too delayed',
          'Mars has no rocky terrain to drive across',
          'Joysticks stop working inside control rooms',
          'The rover cannot turn left or right',
        ],
        correctChoice: 'Radio signals take 4 to 22 minutes each way, making real-time steering too delayed',
        explanation: 'Great space-science reasoning! Light-speed signal delay makes live steering unsafe.',
      },
      {
        question: 'How does the rover safely avoid jagged boulders during its daily drive?',
        choices: [
          'Onboard hazard-avoidance software guides it autonomously using tested daily commands',
          'Astronauts walk ahead of it holding lanterns',
          'It floats above every rock on a helium balloon',
          'It only drives during Martian rainstorms',
        ],
        correctChoice: 'Onboard hazard-avoidance software guides it autonomously using tested daily commands',
        explanation: 'Spot on! Combining human route planning with onboard autonomy keeps the rover safe.',
      },
      {
        question: 'Why do scientists command the rover to drill rock cores in ancient dry riverbeds?',
        choices: [
          'To search for clues about Mars’s watery past',
          'To plant oak trees on the Martian surface',
          'To mine silver for telescope mirrors',
          'To measure the depth of Martian oceans today',
        ],
        correctChoice: 'To search for clues about Mars’s watery past',
        explanation: 'Exact scientific purpose! Ancient riverbeds preserve mineral clues from billions of years ago.',
      },
    ],
  },
  {
    slug: 'g6-silk-road',
    gradeLevel: 6,
    theme: 'History',
    title: 'Crossroads of the Ancient Silk Road',
    text: 'For more than a thousand years, the Silk Road was not a single paved highway, but an intricate web of overland caravan trails and sea lanes linking bustling cities from East Asia all the way to the Mediterranean Sea. Because desert dunes, towering mountain passes, and unpredictable storms made a continuous journey nearly impossible, very few merchants ever traveled the entire route alone. Instead, goods passed through lively oasis trading hubs such as Samarkand and Kashgar, where traders rested camels, repaired wagons, and bartered with neighbors from distant kingdoms. While shimmering Chinese silk, fragrant cinnamon, and finely blown glassware fetched high prices in every bazaar, the Silk Road’s most lasting cargo could not be weighed on a scale. Alongside spices and textiles traveled mathematics, astronomical charts, papermaking techniques, musical instruments, and folktales—ideas that blended across cultures and reshaped human civilization for centuries.',
    questions: [
      {
        question: 'Why did very few individual merchants travel the entire length of the Silk Road?',
        choices: [
          'Deserts, towering mountains, and storms made relay trading through oasis hubs much safer',
          'Every bridge along the route was closed to wagons',
          'Merchants were only allowed to walk for one day',
          'No maps or compasses existed in any region',
        ],
        correctChoice: 'Deserts, towering mountains, and storms made relay trading through oasis hubs much safer',
        explanation: 'Sharp historical understanding! Goods moved in relays from one trading hub to the next.',
      },
      {
        question: 'What does the passage describe as the Silk Road’s “most lasting cargo”?',
        choices: [
          'Shared ideas like mathematics, astronomy, papermaking, music, and stories',
          'Heavy blocks of marble and granite',
          'Steam engines and telegraph cables',
          'Icebergs towed from northern seas',
        ],
        correctChoice: 'Shared ideas like mathematics, astronomy, papermaking, music, and stories',
        explanation: 'Insightful reading! Cultural and scientific exchange outlasted every physical good.',
      },
      {
        question: 'Which two distant regions did the Silk Road network connect?',
        choices: [
          'East Asia and the Mediterranean Sea',
          'Antarctica and Greenland',
          'Alaska and Hawaii',
          'South America and Australia',
        ],
        correctChoice: 'East Asia and the Mediterranean Sea',
        explanation: 'Exact geography match!',
      },
    ],
  },
];

// Merge extra grounded questions so every curated K–6 reading story has 4 comprehension questions
export const CURATED_STORIES = RAW_CURATED_STORIES.map((story) => {
  const extras = CURATED_STORY_EXTRA_QUESTIONS[story.slug] || [];
  if (story.questions.length >= 4 || extras.length === 0) {
    return story;
  }
  return {
    ...story,
    questions: [...story.questions, ...extras].slice(0, 4),
  };
});

/**
 * Idempotently seeds all 28 curated K-6 stories into reading_passages
 * and all 28 curated K-6 math concepts (4/grade) with illustrated storyboards into concept_library.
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

  await syncCuratedMathConcepts(connection);

  console.log(
    `📚 Seeded ${CURATED_STORIES.length} K–6 reading stories (4/grade) & ${CURATED_MATH_CONCEPTS.length} K–6 math concepts (20/grade with illustrated slides)!`
  );
}

/**
 * Idempotently upserts all 140 curated K-6 math concepts into `concept_library`.
 * Safe to invoke automatically on server boot so local & production databases stay synced.
 */
export async function syncCuratedMathConcepts(connection = pool) {
  for (const concept of CURATED_MATH_CONCEPTS) {
    await connection.query(
      `INSERT INTO concept_library (
        concept_tag, title, grade_level, subject, summary,
        video_status, video_url, duration_seconds, storyboard_json
      ) VALUES (?, ?, ?, ?, ?, 'ready', NULL, 24.00, ?)
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        grade_level = VALUES(grade_level),
        summary = VALUES(summary),
        video_status = 'ready',
        storyboard_json = VALUES(storyboard_json)`,
      [
        concept.conceptTag,
        concept.title,
        concept.gradeLevel,
        concept.subject,
        concept.summary,
        JSON.stringify(getStoryboardForConcept(concept)),
      ]
    );
  }
}
