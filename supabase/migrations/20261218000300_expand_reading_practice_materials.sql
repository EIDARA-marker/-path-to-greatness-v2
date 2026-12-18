-- Expand the three legacy Reading practice records and give each a complete six-question set.
-- These remain practice materials, not official full-exam papers.
UPDATE public.reading_materials
SET passage = $p$A NEW ROUTINE

Maya decided to change a few parts of her daily routine at the beginning of the school term. She used to leave home at the last minute, which often made her feel rushed. Now she prepares her school bag the night before and checks the weather so that she can choose suitable clothes. On three mornings each week, she walks to school with her neighbour, Lina. The journey takes about fifteen minutes, and they usually talk about their plans for the day.

In the evening, Maya tries to finish her homework before dinner. After that, she reads for twenty minutes. At first, she found it difficult to put her phone away because she was used to checking messages. She now leaves it charging in another room. This small change helps her concentrate on her book and get ready for sleep.

Maya says the routine has made her mornings calmer, although she does not follow it perfectly every day. When it rains heavily, her father drives her to school. She believes that a useful routine should be realistic rather than strict. Her next goal is to prepare simple breakfasts herself at weekends.$p$,
questions = $q$[
 {"kind":"mcq","q":"When did Maya decide to change her routine?","choices":["At the end of the school year","At the beginning of the school term","During the winter holiday","After moving house"],"answer":1,"explanationUz":"U yangi o‘quv davri boshida tartibini o‘zgartirdi."},
 {"kind":"gap","q":"Maya prepares her school ______ the night before.","answer":"bag","explanationUz":"Matnda school bag deyiladi."},
 {"kind":"mcq","q":"How long does the walk to school take?","choices":["About ten minutes","About fifteen minutes","About twenty minutes","About half an hour"],"answer":1,"explanationUz":"Yo‘l taxminan 15 daqiqa davom etadi."},
 {"kind":"tfng","q":"Maya walks to school with Lina every weekday.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"FALSE","explanationUz":"Matnda haftasiga uch tongda yurishi aytilgan."},
 {"kind":"short","q":"Where does Maya leave her phone in the evening?","answer":"another room","explanationUz":"Telefonini boshqa xonada quvvatlashga qo‘yadi."},
 {"kind":"tfng","q":"Maya thinks a good routine should be realistic.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"TRUE","explanationUz":"Matnda routine realistic rather than strict bo‘lishi kerakligi aytilgan."}
]$q$::jsonb
WHERE id=3;

UPDATE public.reading_materials
SET passage = $p$RETHINKING PUBLIC TRANSPORT

Traffic congestion is a familiar problem in many growing cities. In the past, some local authorities responded by widening roads and building additional car parks. These projects can make journeys easier for a short time, but they may also encourage more people to drive. As traffic increases again, the city can find itself facing the same problem with more expensive roads to maintain.

A different approach is to make public transport reliable and easy to use. Buses that arrive regularly, clear information at stops and simple ticket systems can make a real difference. Some cities have introduced bus lanes so that public transport does not spend as much time waiting in traffic. Others have connected train stations with cycling routes and safe walking paths.

These changes require planning and investment. Shops may worry that removing parking spaces will reduce the number of customers, while residents may need time to adjust to new travel habits. Transport planners therefore need to explain the reasons for changes and listen to local concerns.

Many experts argue that no single solution works everywhere. A large city may need trains and frequent buses, while a smaller town may benefit more from flexible bus services and safe routes for bicycles. The main aim is to give people practical alternatives so that using a car is not the only convenient choice.$p$,
questions = $q$[
 {"kind":"mcq","q":"Why can widening roads fail to solve congestion permanently?","choices":["Roads become too narrow","More people may decide to drive","Buses become free","People stop travelling"],"answer":1,"explanationUz":"Kengroq yo‘llar ko‘proq haydovchilarni jalb qilishi mumkin."},
 {"kind":"gap","q":"Some cities introduce bus ______ to help buses avoid traffic.","answer":"lanes","explanationUz":"Matnda bus lanes iborasi ishlatilgan."},
 {"kind":"mcq","q":"What can make public transport easier to use?","choices":["Unclear timetables","Irregular services","Reliable buses and clear information","More car parks"],"answer":2,"explanationUz":"Ishonchli avtobuslar va aniq ma’lumot muhim."},
 {"kind":"tfng","q":"Every city should use exactly the same transport solution.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"FALSE","explanationUz":"Matnda har bir shahar uchun yagona yechim yo‘qligi aytiladi."},
 {"kind":"short","q":"What may shops worry about if parking spaces are removed?","answer":"customers","explanationUz":"Do‘konlar mijozlar soni kamayishidan xavotir olishi mumkin."},
 {"kind":"tfng","q":"The passage says cycling routes can be connected with train stations.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"TRUE","explanationUz":"Matnda cycling routes va train stations bog‘lanishi aytilgan."}
]$q$::jsonb
WHERE id=2;

UPDATE public.reading_materials
SET passage = $p$GREEN SPACES IN MODERN CITIES

Many cities are creating small parks, planting trees along busy streets and turning unused areas into community gardens. These green spaces can make neighbourhoods more pleasant, but they also provide practical benefits. Trees offer shade during hot weather, while plants can absorb some rainwater and create habitats for birds and insects. Even a small green area can give residents a place to pause during a busy day.

Researchers also study how parks affect people's daily lives. Residents who live near a park may have more opportunities to walk, meet neighbours and spend time outdoors. Children can use safe play areas, and older people may enjoy walking paths with benches where they can rest. Green spaces can therefore support both physical activity and social contact.

However, creating a successful park requires careful planning. City authorities need to consider the amount of water available, the cost of regular maintenance and access for people with different needs. A park that looks attractive when it first opens may become difficult to use if paths are damaged or rubbish is not collected. Local residents can help planners understand which facilities would be most useful.

A successful green space is not simply an attractive place. It should be safe, well cared for and easy for the community to reach. When residents are involved in planning and looking after a park, they are more likely to feel that it belongs to them.$p$
WHERE id=8;

UPDATE public.reading_materials
SET questions = $q$[
 {"kind":"mcq","q":"What can trees provide during hot weather?","choices":["More traffic","Shade","Higher buildings","Louder streets"],"answer":1,"explanationUz":"Daraxtlar issiq havoda soya beradi."},
 {"kind":"short","q":"Name one thing city authorities need to consider when creating green spaces.","answer":["water","maintenance","access"],"explanationUz":"Matnda suv, parvarish va qulay kirish masalalari sanalgan."},
 {"kind":"tfng","q":"The passage says that parks can give residents opportunities to meet neighbours.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"TRUE","explanationUz":"Parklar odamlar uchrashishi uchun imkoniyat yaratadi."},
 {"kind":"mcq","q":"Why is maintenance important?","choices":["It keeps green spaces safe and useful","It makes parks private","It removes the need for planning","It stops all rainfall"],"answer":0,"explanationUz":"Parkni xavfsiz va foydali holatda saqlash kerak."},
 {"kind":"tfng","q":"The passage gives an exact number of trees that every city should plant.","choices":["TRUE","FALSE","NOT GIVEN"],"answer":"NOT GIVEN","explanationUz":"Aniq son ko‘rsatilmagan."},
 {"kind":"short","q":"What should a successful park be easy for the community to do?","answer":"reach","explanationUz":"Matnda park jamoa uchun easy to reach bo‘lishi kerakligi aytiladi."}
]$q$::jsonb
WHERE id=8;
