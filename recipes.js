// Nutrient planning values per 100 g or 100 ml, rounded for common supermarket ingredients.
// Each row gives name, unit, package, kcal, protein, typical package budget by CAD/USD/GBP/EUR/AUD.
const ingredients={
 steak:['Sirloin steak','g',454,195,22,16,12,9,11,16],
 potato:['Potatoes','g',1000,77,2,2.80,2.5,1.6,2,3.5],
 oil:['Olive oil','ml',500,810,0,9,8,5,6,10],
 parsley:['Flat-leaf parsley','g',50,36,3,1.5,1.5,.8,1,3],
 garlic:['Garlic','g',60,149,6,1,.9,.6,.7,1.5],
 chicken:['Chicken breast','g',500,120,22.5,9,7,4.5,6,7],
 broccoli:['Broccoli','g',350,34,2.8,2.5,2,1,1.5,2.8],
 rice:['Dry white rice','g',1000,365,7,4,3.8,1.8,2.5,3.5],
 lemon:['Lemon juice','ml',250,22,.4,2.5,2,1.2,1.7,2.5],
 leek:['Leeks','g',250,61,1.5,3.5,3,1.5,1.5,3.5],
 milk:['Milk','ml',1000,50,3.3,2.8,2,1.4,1.4,2.2],
 bread:['Sourdough','g',500,260,9,4.5,4,2.2,2.8,5],
 pasta:['Dry short pasta','g',500,360,12,2.5,2,1.5,1.8,2.5],
 pesto:['Basil pesto','g',190,460,4,5,4.5,2.4,2.8,4],
 tomatoes:['Cherry tomatoes','g',250,18,.9,3,3,1.6,2,3.5],
 cheese:['Parmesan','g',150,420,36,7,6,3,4,6],
 shrimp:['Cooked peeled shrimp','g',340,99,24,14,12,6.5,9,12],
 kale:['Green kale','g',200,35,3,3,2.8,1.5,2.5,4],
 chickpeas:['Chickpeas, drained','g',240,139,7,1.6,1.4,.7,1,1.4],
 salmon:['Salmon fillets','g',250,208,20,10,9,5.5,6,10],
 berries:['Blackberries','g',170,43,1.4,4,4,2.8,3.5,5],
 yogurt:['Plain Greek yogurt','g',650,73,10,6,5,3.5,4,6],
 oats:['Rolled oats','g',1000,379,13,4,4,1.8,2.2,3],
 honey:['Honey','g',375,304,.3,6,6,3,5,6]
};
// Amounts per person. Serving controls scale both shopping quantities and nutrition totals.
const recipes=[
 ['Garlic steak & crispy potatoes',35,'Beef',{steak:150,potato:230,oil:12,parsley:8,garlic:4},[
 'Heat the oven to 220°C (425°F). Cut potatoes into small wedges, toss with half the oil and spread out on a tray. Roast for 25–30 minutes, turning once.',
 'Chop the parsley and garlic finely. Mix with the remaining oil and a pinch of salt.',
 'Sear the steak in a hot skillet, turning as it browns, until the centre reaches at least 63°C (145°F). Rest for 3 minutes. Slice across the grain and spoon the herb oil over the steak and potatoes.']],
 ['Lemon chicken & broccoli rice',25,'Chicken',{chicken:150,broccoli:110,rice:65,oil:8,lemon:15,garlic:4},[
 'Cook the rice according to the package. Cut the broccoli into small florets and slice the chicken into even strips on a separate board.',
 'Heat half the oil in a skillet. Brown the broccoli, add a splash of water and cover for 3 minutes. Transfer to a clean bowl.',
 'Fry the chicken in the remaining oil until the thickest piece reaches 74°C (165°F). Add minced garlic for 30 seconds, fold in the broccoli and lemon juice, and serve over the rice.']],
 ['Silky leek & potato soup',30,'Vegetarian',{leek:125,potato:200,milk:125,oil:8,bread:50,garlic:3},[
 'Rinse the sliced leeks well. Soften them in the oil over medium heat for 5 minutes. Set aside a spoonful for the top.',
 'Add minced garlic, diced potatoes and just enough water to cover. Simmer for 15–18 minutes until tender.',
 'Remove from the heat. Blend carefully with an immersion blender, then stir in the milk. Warm gently, season and top with the reserved leeks and toasted sourdough.']],
 ['Pesto penne with blistered tomatoes',20,'Meatless',{pasta:90,pesto:25,tomatoes:100,cheese:12},[
 'Boil the pasta in salted water until just tender. Save a cup of the cooking water before draining.',
 'Halve the tomatoes. Place cut side down in a hot non-stick skillet and cook until lightly charred and juicy.',
 'Off the heat, toss pasta and tomatoes with the pesto. Loosen with a splash of cooking water and finish with shaved Parmesan. For a vegetarian version, check the rennet in both pesto and cheese.']],
 ['Garlic shrimp & leek rice bowls',25,'Seafood',{shrimp:110,leek:75,rice:70,garlic:4,oil:9,parsley:5,lemon:12},[
 'Cook the rice as directed. Rinse and thinly slice the leeks. Pat the thawed, cooked shrimp dry.',
 'Soften the leeks in olive oil over medium heat for 6 minutes. Stir in the chopped garlic for 30 seconds.',
 'Stir in the shrimp and heat through to 74°C (165°F). Finish with lemon juice and chopped parsley. Spoon over hot rice.']],
 ['Crispy chickpea & kale bowls',35,'Vegan',{kale:65,chickpeas:120,potato:180,lemon:15,oil:12,garlic:3},[
 'Heat the oven to 220°C (425°F). Drain the chickpeas and pat dry. Chop potatoes into 2 cm cubes.',
 'Toss potatoes and chickpeas with half the oil and a pinch of salt. Roast for 25–30 minutes, turning halfway, until crisp.',
 'Strip the stems from the kale. Rub the leaves with lemon juice, crushed garlic and remaining oil until tender. Toss with the hot potatoes and chickpeas.']],
 ['Seared salmon & broccoli mash',30,'Seafood',{salmon:125,potato:200,broccoli:110,milk:40,oil:7,lemon:10},[
 'Cover cubed potatoes with water. Boil for 12–15 minutes until soft. Steam the broccoli in a basket above the potatoes for the last 5 minutes.',
 'Heat oil in a skillet. Cook the salmon skin side down until crisp. Turn and cook until the thickest part reaches 70°C (158°F).',
 'Drain the potatoes and mash with the milk. Season to taste. Serve with the salmon and broccoli, finished with lemon juice.']],
 ['Blackberry & honey oats',10,'Vegetarian',{berries:85,yogurt:100,oats:55,milk:150,honey:8},[
 'Combine the oats and milk with a splash of water and a pinch of salt in a saucepan.',
 'Simmer gently, stirring for 5–7 minutes until creamy. Add water if needed.',
 'Rinse the blackberries. Crush a few into the oats, spoon over the yogurt and top with the remaining berries and a drizzle of honey.']],
 ['Tomato chicken penne',25,'Chicken',{chicken:120,pasta:80,tomatoes:120,garlic:4,oil:8,cheese:10},[
 'Cook the pasta until al dente. Save a cup of cooking water, then drain.',
 'Dice the chicken. Brown in olive oil until it reaches 74°C (165°F) at the centre. Transfer to a clean plate.',
 'Soften halved tomatoes in the same pan until jammy. Stir in minced garlic for 30 seconds. Add the pasta, chicken and a splash of cooking water. Toss with grated Parmesan.']]
];
if(typeof module!=='undefined')module.exports={ingredients,recipes};
