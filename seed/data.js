// DEMONSTRATION DATA. Destination and attraction names are real places; descriptions are brief
// summaries. Hotels and restaurants are FICTIONAL. All prices, ratings and coordinates are approximate samples.
// Row: name | state | lat | lng | categories | budget | rating | best time | wiki title | description | attractions (Name:Type;...)
const destinations = `
Goa|Goa|15.4909|73.8278|Beach,Adventure|12000|4.7|November to February|Goa|Sun-washed beaches, Portuguese-era churches and a relaxed coastal rhythm.|Baga Beach:Beach;Fort Aguada:Fort;Basilica of Bom Jesus:Church;Dudhsagar Falls:Waterfall
Manali|Himachal Pradesh|32.2396|77.1887|Mountain,Adventure|11000|4.6|October to June|Manali, Himachal Pradesh|A Himalayan valley town of cedar forests, snow views and mountain passes.|Solang Valley:Adventure;Hidimba Devi Temple:Temple;Rohtang Pass:Sightseeing
Srinagar|Jammu and Kashmir|34.0837|74.7973|Mountain,Nature|18000|4.8|April to October|Srinagar|The heart of Kashmir, known for Dal Lake, shikaras and Mughal gardens.|Dal Lake:Lake;Shalimar Bagh:Garden;Shankaracharya Temple:Temple
Jaipur|Rajasthan|26.9124|75.7873|Heritage|10000|4.6|October to March|Jaipur|The Pink City of hill forts, palaces and busy craft bazaars.|Amber Fort:Fort;Hawa Mahal:Palace;City Palace Jaipur:Museum
Alappuzha|Kerala|9.4981|76.3388|Nature,Beach|15000|4.7|September to March|Alappuzha|Kerala's backwater country of houseboats, palms and quiet canals.|Alappuzha Beach:Beach;Vembanad Lake:Lake;Krishnapuram Palace:Museum
Lonavala|Maharashtra|18.7481|73.4072|Mountain,Nature|6000|4.3|June to February|Lonavala|A Sahyadri hill station that turns vividly green in the monsoon.|Bhushi Dam:Sightseeing;Karla Caves:Heritage;Lohagad Fort:Fort
Mahabaleshwar|Maharashtra|17.9307|73.6477|Mountain,Nature|8000|4.4|October to June|Mahabaleshwar|Valley viewpoints, strawberry farms and cool plateau air.|Venna Lake:Lake;Arthur's Seat:Viewpoint;Pratapgad:Fort
Port Blair|Andaman and Nicobar|11.6234|92.7265|Beach,Adventure|28000|4.7|October to May|Port Blair|Gateway to the Andaman islands, clear water and coral reefs.|Cellular Jail:Museum;Radhanagar Beach:Beach;Ross Island:Heritage
Darjeeling|West Bengal|27.0410|88.2663|Mountain,Nature|11000|4.5|March to May|Darjeeling|Tea gardens, a heritage toy train and views towards Kangchenjunga.|Tiger Hill:Viewpoint;Batasia Loop:Sightseeing;Peace Pagoda Darjeeling:Temple
Udaipur|Rajasthan|24.5854|73.7125|Heritage|13000|4.7|October to March|Udaipur|Lakeside palaces and old-city lanes framed by the Aravalli hills.|Lake Pichola:Lake;City Palace Udaipur:Palace;Jag Mandir:Palace
Rishikesh|Uttarakhand|30.0869|78.2676|Spiritual,Adventure|7000|4.5|September to April|Rishikesh|Riverside ashrams, evening aarti and white-water rafting on the Ganga.|Lakshman Jhula:Sightseeing;Triveni Ghat:Temple;Neer Garh Waterfall:Waterfall
Ooty|Tamil Nadu|11.4102|76.6950|Mountain,Nature|9000|4.4|October to June|Ooty|A Nilgiri hill town of gardens, lakes and a mountain railway.|Ooty Lake:Lake;Government Botanical Garden:Garden;Doddabetta:Viewpoint
Shimla|Himachal Pradesh|31.1048|77.1734|Mountain,Heritage|10000|4.4|March to June|Shimla|Colonial architecture along pine-covered Himalayan ridges.|The Ridge Shimla:Sightseeing;Jakhoo Temple:Temple;Viceregal Lodge:Museum
Coorg|Karnataka|12.4244|75.7382|Nature,Mountain|11000|4.5|October to March|Kodagu district|Coffee estates, misty hills and waterfalls in the Western Ghats.|Abbey Falls:Waterfall;Raja's Seat:Viewpoint;Dubare Elephant Camp:Adventure
Munnar|Kerala|10.0889|77.0595|Mountain,Nature|10000|4.7|September to March|Munnar|Rolling tea plantations and cool, cloud-wrapped peaks.|Eravikulam National Park:Wildlife;Mattupetty Dam:Sightseeing;Anamudi:Adventure
Agra|Uttar Pradesh|27.1767|78.0081|Heritage|7000|4.6|October to March|Agra|Home of the Taj Mahal and some of India's finest Mughal architecture.|Taj Mahal:Heritage;Agra Fort:Fort;Fatehpur Sikri:Heritage
Varanasi|Uttar Pradesh|25.3176|82.9739|Spiritual,Heritage|7000|4.5|October to March|Varanasi|Ancient ghats on the Ganga, evening ceremonies and silk weaving.|Dashashwamedh Ghat:Sightseeing;Kashi Vishwanath Temple:Temple;Sarnath:Museum
Hyderabad|Telangana|17.3850|78.4867|Heritage|9000|4.4|October to February|Hyderabad|Nizam-era monuments, bazaars and celebrated biryani.|Charminar:Heritage;Golconda Fort:Fort;Salar Jung Museum:Museum
Mumbai|Maharashtra|19.0760|72.8777|Beach,Heritage|14000|4.5|November to February|Mumbai|A sea-facing metropolis of Victorian landmarks, cinema and street food.|Gateway of India:Heritage;Marine Drive:Sightseeing;Elephanta Caves:Heritage
Pune|Maharashtra|18.5204|73.8567|Heritage,Nature|6000|4.3|July to February|Pune|A lively Deccan city of Maratha history and nearby hill forts.|Shaniwar Wada:Fort;Aga Khan Palace:Museum;Sinhagad:Fort
Leh|Ladakh|34.1526|77.5771|Mountain,Adventure|24000|4.8|June to September|Leh|High-altitude desert, monasteries and some of India's starkest landscapes.|Pangong Tso:Lake;Thiksey Monastery:Temple;Khardung La:Adventure
Hampi|Karnataka|15.3350|76.4600|Heritage,Spiritual|7000|4.7|October to February|Hampi|Vijayanagara ruins scattered among giant granite boulders.|Virupaksha Temple Hampi:Temple;Vittala Temple:Heritage;Matanga Hill:Viewpoint
`.trim().split('\n').map((row) => {
  const [name, state, lat, lng, categories, price, rating, bestTime, wiki, description, attractions] = row.split('|');
  return {
    name, state, lat: +lat, lng: +lng, categories: categories.split(','), price: +price, rating: +rating, bestTime, wiki, description,
    attractions: attractions.split(';').map((a) => a.split(':')),
  };
});

const blogs = [
  ['A first-timer’s guide to packing for the Himalayas', 'Guides', 'Layers beat bulk. What to carry for cold mornings and bright afternoons.', 'Manali, Himachal Pradesh',
    'Mountain weather changes quickly, so build your bag around layers: a breathable base, a warm mid layer and a windproof shell.\n\nWear broken-in shoes with good grip. Sunscreen and sunglasses matter even when the air feels cold.\n\nAt high altitude, plan a slow first day, drink water often and speak to a doctor before travelling if you have a health condition.'],
  ['Monsoon escapes in the Sahyadris', 'Seasonal', 'Waterfalls, green ridges and how to enjoy them safely.', 'Lonavala',
    'The Western Ghats change completely once the rains arrive. Lonavala and Mahabaleshwar make easy weekend bases.\n\nStart early to avoid traffic, keep away from the edges of waterfalls and follow local closure notices.\n\nA light rain jacket and a dry bag for your phone go a long way.'],
  ['Eating your way through old Indian cities', 'Food', 'A gentle approach to street food in heritage quarters.', 'Varanasi',
    'Old city lanes are a tasting menu on foot. Pick busy stalls where food is cooked to order.\n\nStart with small portions, carry drinking water and ask locals what is in season.\n\nLeave time between stops; walking is half the pleasure.'],
  ['Travelling lighter and kinder', 'Responsible travel', 'Small choices that help the places you love.', 'Munnar',
    'Carry a refillable bottle and refuse single-use plastic where you can.\n\nStay on marked trails, respect dress codes at places of worship and ask before photographing people.\n\nSpending with local guides and family businesses keeps money in the community.'],
];

module.exports = { destinations, blogs };
