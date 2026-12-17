'use strict';
// All calculations below also run in the offline Node suite.
const Experience=(()=>{
 const clean=x=>String(x??'').normalize('NFD').toLowerCase().replace(/[^a-z0-9א-ת]/g,'');
 // Local Hebrew transliterations for the JJNba roster and archived player spellings.
 const namesHE={
  "Jimmy Butler III": "ג׳ימי באטלר השלישי",
  "Bradley Beal": "בראדלי ביל",
  "CJ McCollum": "סי ג׳יי מקולום",
  "Jordan Clarkson": "ג׳ורדן קלארקסון",
  "Javonte Green": "ג׳בונטה גרין",
  "Taurean Prince": "טוריאן פרינס",
  "Fred VanVleet": "פרד ואנווליט",
  "Luke Kornet": "לוק קורנט",
  "Myles Turner": "מיילס טרנר",
  "Kyle Kuzma": "קייל קוזמה",
  "Moritz Wagner": "מוריץ ואגנר",
  "Ben Simmons": "בן סימונס",
  "Dean Wade": "דין וייד",
  "Donte DiVincenzo": "דונטה דיווינצ׳נזו",
  "Jonathan Isaac": "ג׳ונתן אייזק",
  "Ty Jerome": "טיי ג׳רום",
  "Payton Pritchard": "פייטון פריצ׳רד",
  "Isaiah Hartenstein": "אייזיאה הרטנשטיין",
  "P.J. Washington": "פי ג׳יי וושינגטון",
  "Paul Reed": "פול ריד",
  "Collin Gillespie": "קולין גילספי",
  "Mitchell Robinson": "מיטשל רובינסון",
  "Keldon Johnson": "קלדון ג׳ונסון",
  "Jordan Miller": "ג׳ורדן מילר",
  "Trey Murphy III": "טריי מרפי השלישי",
  "Trayce Jackson-Davis": "טרייס ג׳קסון־דייוויס",
  "Toumani Camara": "טומאני קמארה",
  "Miles McBride": "מיילס מקברייד",
  "Moses Moody": "מוזס מודי",
  "Jaylen Clark": "ג׳יילן קלארק",
  "Josh Green": "ג׳וש גרין",
  "Terrence Shannon Jr.": "טרנס שאנון ג׳וניור",
  "Jaime Jaquez Jr.": "חיימה חאקז ג׳וניור",
  "Justin Champagnie": "ג׳סטין שמפני",
  "Ben Sheppard": "בן שפרד",
  "Jalen Duren": "ג׳יילן דורן",
  "Vit Krejci": "ויט קרייצ׳י",
  "Spencer Jones": "ספנסר ג׳ונס",
  "Quenton Jackson": "קוונטון ג׳קסון",
  "Keegan Murray": "קיגן מארי",
  "Lawson Lovering": "לוסון לאברינג",
  "Jamir Watkins": "ג׳מיר ווטקינס",
  "Bennedict Mathurin": "בנדיקט מתורין",
  "Dereck Lively II": "דרק לייבלי השני",
  "Cason Wallace": "קייסון וואלאס",
  "Bronny James": "ברוני ג׳יימס",
  "Mark Williams": "מארק ויליאמס",
  "Mouhamed Gueye": "מוחמד גיי",
  "Ariel Hukporti": "אריאל הוקפורטי",
  "Asa Newell": "אייסה ניואל",
  "Shaedon Sharpe": "שיידון שארפ",
  "Tristan Vukcevic": "טריסטן ווקצ׳ביץ׳",
  "Karlo Matkovic": "קרלו מטקוביץ׳",
  "Dylan Harper": "דילן הארפר",
  "Cameron Boozer": "קמרון בוזר",
  "Koa Peat": "קואה פיט",
  "Darryn Peterson": "דארין פיטרסון",
  "Leonard Miller": "לנארד מילר",
  "Kon Knueppel": "קון קנופל",
  "Thomas Sorber": "תומאס סורבר",
  "Collin Murray-Boyles": "קולין מארי־בוילס",
  "Caleb Wilson": "קיילב וילסון",
  "Jayden Quaintance": "ג׳יידן קוויינטנס",
  "Richie Saunders": "ריצ׳י סונדרס",
  "GG Jackson": "ג׳י ג׳י ג׳קסון",
  "Henri Veesaar": "הנרי וייסאר",
  "Jett Howard": "ג׳ט הווארד",
  "Nae'Qwan Tomlin": "נייקוואן טומלין",
  "Izaiyah Nelson": "איזאיה נלסון",
  "Tarik Biberovic": "טאריק ביברוביץ׳",
  "Noah Penda": "נואה פנדה",
  "Yang Hansen": "יאנג האנסן",
  "Karim Lopez": "כרים לופס",
  "Sergio de Larrea": "סרחיו דה לאראה",
  "Nolan Traore": "נולאן טראורה",
  "Joan Beringer": "ז׳ואן ברינגר",
  "Mohamed Diawara": "מוחמד דיאוורה",
  "Jamison Battle": "ג׳יימיסון באטל",
  "Jakob Poeltl": "יאקוב פולטל",
  "Ja'Kobe Walter": "ג׳קובי וולטר",
  "Kyle Anderson": "קייל אנדרסון",
  "Allen Graves": "אלן גרייבס",
  "Nate Bittle": "נייט ביטל",
  "Malachi Smith": "מלאכי סמית׳",
  "Jamal Shead": "ג׳מאל שיד",
  "Jaden Bradley": "ג׳יידן בראדלי",
  "Alijah Martin": "אלייז׳ה מרטין",
  "Moussa Diabate": "מוסא דיאבטה",
  "Naz Reid": "נאז ריד",
  "Grayson Allen": "גרייסון אלן",
  "Grant Williams": "גרנט ויליאמס",
  "Tidjane Salaun": "טידג׳אן סלאון",
  "Ryan Kalkbrenner": "ראיין קלקברנר",
  "Dennis Schroder": "דניס שרודר",
  "Sion James": "סיון ג׳יימס",
  "Christian Anderson": "כריסטיאן אנדרסון",
  "Royce O'Neale": "רויס אוניל",
  "Dyson Daniels": "דייסון דניאלס",
  "C.J. McCollum": "סי ג׳יי מקולום",
  "Luguentz Dort": "לו דורט",
  "Onyeka Okongwu": "אונייקה אוקונגוו",
  "Nickeil Alexander-Walker": "ניקיל אלכסנדר־ווקר",
  "Dorian Finney-Smith": "דוריאן פיני־סמית׳",
  "Jock Landale": "ג׳וק לנדייל",
  "Corey Kispert": "קורי קיספרט",
  "Aaron Wiggins": "ארון ויגינס",
  "Kingston Flemings": "קינגסטון פלמינגס",
  "Zuby Ejiofor": "זובי אג׳יופור",
  "RayJ Dennis": "ריי ג׳יי דניס",
  "Jalen Wilson": "ג׳יילן וילסון",
  "Rafael Castro": "רפאל קסטרו",
  "Paul George": "פול ג׳ורג׳",
  "Sam Hauser": "סם האוזר",
  "Ron Harper Jr.": "רון הארפר ג׳וניור",
  "Chris Cenac Jr": "כריס סינאק ג׳וניור",
  "Hugo González": "הוגו גונסאלס",
  "Luka Garza": "לוקה גארזה",
  "Baylor Scheierman": "ביילור שיירמן",
  "Neemias Queta": "נמיאש קייטה",
  "Mike Conley": "מייק קונלי",
  "Jordan Walsh": "ג׳ורדן וולש",
  "Devin Carter": "דווין קרטר",
  "Amari Williams": "אמארי ויליאמס",
  "Dillon Mitchell": "דילון מיטשל",
  "Jordan Poole": "ג׳ורדן פול",
  "Day'Ron Sharpe": "דיירון שארפ",
  "Keon Ellis": "קיאון אליס",
  "Mikel Brown Jr": "מייקל בראון ג׳וניור",
  "Egor Dëmin": "יגור דמין",
  "Noah Clowney": "נואה קלאוני",
  "Josh Minott": "ג׳וש מיינוט",
  "Nolan Traoré": "נולאן טראורה",
  "Drake Powell": "דרייק פאוול",
  "Ben Saraf": "בן שרף",
  "Joshua Jefferson": "ג׳ושוע ג׳פרסון",
  "Danny Wolf": "דני וולף",
  "Tyler Bilodeau": "טיילר בילודו",
  "Chaney Johnson": "צ׳ייני ג׳ונסון",
  "Grant Nelson": "גרנט נלסון",
  "Dennis Schröder": "דניס שרודר",
  "Tidjane Salaün": "טידג׳אן סלאון",
  "Hannes Steinbach": "האנס שטיינבאך",
  "Christian Anderson Jr": "כריסטיאן אנדרסון ג׳וניור",
  "Liam McNeeley": "ליאם מקנילי",
  "P.J Hall": "פי ג׳יי הול",
  "Kylan Boswell": "קיילן בוסוול",
  "Michael Ajayi": "מייקל אג׳אי",
  "Josh Giddey": "ג׳וש גידי",
  "Nic Claxton": "ניק קלקסטון",
  "Norman Powell": "נורמן פאוול",
  "Patrick Williams": "פטריק ויליאמס",
  "Isaac Okoro": "אייזק אוקורו",
  "Buddy Hield": "באדי הילד",
  "Jalen Smith": "ג׳יילן סמית׳",
  "Zach Collins": "זאק קולינס",
  "Tre Jones": "טרה ג׳ונס",
  "Matas Buzelis": "מאטאס בוזליס",
  "Noa Essengue": "נואה אסנגה",
  "Dailyn Swain": "דיילין סוויין",
  "Jordan Hawkins": "ג׳ורדן הוקינס",
  "Jaylin Sellers": "ג׳יילין סלרס",
  "Tobe Awaka": "טובה אוואקה",
  "Jarrett Allen": "ג׳ארט אלן",
  "Peyton Watson": "פייטון ווטסון",
  "Sam Merrill": "סם מריל",
  "Jaylon Tyson": "ג׳יילון טייסון",
  "Mario Hezonja": "מריו הזוניה",
  "Thomas Bryant": "תומאס בראיינט",
  "Craig Porter Jr.": "קרייג פורטר ג׳וניור",
  "Tyrese Proctor": "טייריס פרוקטור",
  "Meleek Thomas": "מליק תומאס",
  "Khalifa Diop": "חליפה דיופ",
  "Norchad Omier": "נורצ׳אד אומייר",
  "Ernest Udeh Jr": "ארנסט אודה ג׳וניור",
  "Zack Austin": "זאק אוסטין",
  "Daniel Gafford": "דניאל גאפורד",
  "Santi Aldama": "סנטי אלדאמה",
  "Zaccharie Risacher": "זאקרי ריזאשה",
  "Caleb Martin": "קיילב מרטין",
  "Naji Marshall": "נאג׳י מרשל",
  "Max Christie": "מקס כריסטי",
  "Morez Johnson Jr": "מורז ג׳ונסון ג׳וניור",
  "Marcus Sasser": "מרקוס סאסר",
  "Sergio De Larrea": "סרחיו דה לאראה",
  "Tarik Biberović": "טאריק ביברוביץ׳",
  "Moussa Cisse": "מוסא סיסה",
  "Walter Clayton Jr.": "וולטר קלייטון ג׳וניור",
  "Tobi Lawal": "טובי לוואל",
  "Cameron Johnson": "קמרון ג׳ונסון",
  "Christian Braun": "כריסטיאן בראון",
  "Zeke Nnaji": "זיק נאג׳י",
  "Julian Strawther": "ג׳וליאן סטרותר",
  "DaRon Holmes II": "דארון הולמס השני",
  "Marvin Bagley": "מרווין באגלי",
  "Tyus Jones": "טייוס ג׳ונס",
  "Trevon Brazile": "טרבון ברזיל",
  "Alpha Diallo": "אלפא דיאלו",
  "Ryan Nembhard": "ראיין נמבהרד",
  "Cam Whitmore": "קאם ויטמור",
  "Bryce Hopkins": "ברייס הופקינס",
  "John Collins": "ג׳ון קולינס",
  "Duncan Robinson": "דאנקן רובינסון",
  "Isaiah Joe": "אייזיאה ג׳ו",
  "Ausar Thompson": "אוסאר תומפסון",
  "Ron Holland II": "רון הולנד השני",
  "Kevin Huerter": "קווין הרטר",
  "Ebuka Okorie": "אבוקה אוקורי",
  "Daniss Jenkins": "דניס ג׳נקינס",
  "Tolu Smith III": "טולו סמית׳ השלישי",
  "Chaz Lanier": "צ׳אז לנייר",
  "Elijah Harkless": "אלייז׳ה הארקלס",
  "Isaac Jones": "אייזק ג׳ונס",
  "Ugonna Onyenso": "אוגונה אוניינסו",
  "Al Horford": "אל הורפורד",
  "Yaxel Lendeborg": "יאקסל לנדבורג",
  "De'Anthony Melton": "דיאנתוני מלטון",
  "Brandin Podziemski": "ברנדין פודז׳מסקי",
  "Gui Santos": "גי סנטוס",
  "Gary Payton II": "גארי פייטון השני",
  "Georges Niang": "ג׳ורג׳ ניאנג",
  "Charles Bassey": "צ׳ארלס באסי",
  "Brandon Williams": "ברנדון ויליאמס",
  "Will Richard": "וויל ריצ׳רד",
  "L.J Cryer": "אל ג׳יי קרייר",
  "Malevy Leons": "מאלבי לאונס",
  "Graham Ike": "גרהאם אייק",
  "Jabari Smith Jr.": "ג׳בארי סמית׳ ג׳וניור",
  "Tari Eason": "טארי איסון",
  "Steven Adams": "סטיבן אדאמס",
  "Amen Thompson": "אמן תומפסון",
  "Reed Sheppard": "ריד שפרד",
  "Clint Capela": "קלינט קאפלה",
  "Marcus Smart": "מרקוס סמארט",
  "Jae’Sean Tate": "ג׳יישון טייט",
  "Bogdan Bogdanovic": "בוגדן בוגדנוביץ׳",
  "Isaiah Crawford": "אייזיאה קרופורד",
  "Bruce Thornton": "ברוס תורנטון",
  "Quadir Copeland": "קוואדיר קופלנד",
  "Julian Phillips": "ג׳וליאן פיליפס",
  "Oscar Tshiebwe": "אוסקר טשיבווה",
  "Ivica Zubac": "איביצה זובאץ",
  "Andrew Nembhard": "אנדרו נמבהרד",
  "Obi Toppin": "אובי טופין",
  "Aaron Nesmith": "ארון ניסמית׳",
  "T.J. McConnell": "טי ג׳יי מקונל",
  "Jarace Walker": "ג׳אראס ווקר",
  "Kelly Oubre Jr.": "קלי אוברה ג׳וניור",
  "Jay Huff": "ג׳יי האף",
  "Larry Nance Jr.": "לארי נאנס ג׳וניור",
  "Johnny Furphy": "ג׳וני פורפי",
  "Braden Smith": "בריידן סמית׳",
  "Kobe Brown": "קובי בראון",
  "Jalen Slawson": "ג׳יילן סלוסון",
  "Max Strus": "מקס סטרוס",
  "Rui Hachimura": "רוי האצ׳ימורה",
  "Derrick Jones Jr.": "דריק ג׳ונס ג׳וניור",
  "Keaton Wagler": "קיטון וגלר",
  "Brook Lopez": "ברוק לופז",
  "Gradey Dick": "גריידי דיק",
  "Isaiah Jackson": "אייזיאה ג׳קסון",
  "Kris Dunn": "קריס דאן",
  "Yanic Konan Niederhauser": "יאניק קונאן נידרהאוזר",
  "Kobe Sanders": "קובי סנדרס",
  "Baba Miller": "באבא מילר",
  "Cam Christie": "קאם כריסטי",
  "Nick Martinelli": "ניק מרטינלי",
  "Jalen Pickett": "ג׳יילן פיקט",
  "Walker Kessler": "ווקר קסלר",
  "Quentin Grimes": "קוונטין גריימס",
  "Sandro Mamukelashvili": "סנדרו מאמוקלאשווילי",
  "Jarred Vanderbilt": "ג׳ארד ונדרבילט",
  "Jaden Hardy": "ג׳יידן הארדי",
  "Jake LaRavia": "ג׳ייק לאראביה",
  "Cameron Carr": "קמרון קאר",
  "Kevon Looney": "קוון לוני",
  "Ziaire Williams": "זיאייר ויליאמס",
  "Matisse Thybulle": "מאטיס ת׳ייבול",
  "Adou Thiero": "אדו תיירו",
  "Chris Mañon": "כריס מניון",
  "Arthur Kaluma": "ארתור קאלומה",
  "Carson Cooper": "קרסון קופר",
  "Jerami Grant": "ג׳רמי גרנט",
  "Isaiah Stewart": "אייזיאה סטיוארט",
  "Quinten Post": "קווינטן פוסט",
  "Taylor Hendricks": "טיילור הנדריקס",
  "Zach Edey": "זאק אידי",
  "Cedric Coward": "סדריק קאוורד",
  "Kris Murray": "קריס מארי",
  "Olivier-Maxence Prosper": "אוליבייה־מקסנס פרוספר",
  "Scotty Pippen Jr.": "סקוטי פיפן ג׳וניור",
  "Cam Spencer": "קאם ספנסר",
  "G.G. Jackson": "ג׳י ג׳י ג׳קסון",
  "Jaylen Wells": "ג׳יילן ולס",
  "Javon Small": "ג׳בון סמול",
  "Jahmai Mashack": "ג׳מאי מאשאק",
  "Andrew Wiggins": "אנדרו ויגינס",
  "Nikola Jovic": "ניקולה יוביץ׳",
  "Bobby Portis": "בובי פורטיס",
  "Davion Mitchell": "דביון מיטשל",
  "Tim Hardaway Jr.": "טים הארדוויי ג׳וניור",
  "Dru Smith": "דרו סמית׳",
  "Simone Fontecchio": "סימונה פונטקיו",
  "Nick Richards": "ניק ריצ׳רדס",
  "Pelle Larson": "פלה לארסון",
  "Myron Gardner": "מיירון גרדנר",
  "Ryan Conwell": "ראיין קונוול",
  "Tre Donaldson": "טרה דונלדסון",
  "Vladislav Goldin": "ולדיסלב גולדין",
  "Keshad Johnson": "קשאד ג׳ונסון",
  "Tyler Herro": "טיילר הירו",
  "Gary Trent Jr.": "גארי טרנט ג׳וניור",
  "Caris LeVert": "קאריס לוורט",
  "AJ Green": "איי ג׳יי גרין",
  "Brayden Burries": "בריידן בריז",
  "Ousmane Dieng": "אוסמן דיינג",
  "Nate Ament": "נייט איימנט",
  "Kel’el Ware": "קלל וור",
  "Ryan Rollins": "ראיין רולינס",
  "Kasparas Jakucionis": "קספרס יאקוצ׳יוניס",
  "Jericho Sims": "ג׳ריקו סימס",
  "Bogoljub Marković": "בוגוליוב מרקוביץ׳",
  "Cormac Ryan": "קורמק ראיין",
  "Pete Nance": "פיט נאנס",
  "Kam Jones": "קאם ג׳ונס",
  "Jaden McDaniels": "ג׳יידן מקדניאלס",
  "Ayo Dosunmu": "איו דוסונמו",
  "Jonathan Kuminga": "ג׳ונתן קומינגה",
  "Cody Williams": "קודי ויליאמס",
  "Nah'Shon Hyland": "בונז היילנד",
  "Trey Lyles": "טריי ליילס",
  "Isaiah Evans": "אייזיאה אוונס",
  "Rocco Zikarsky": "רוקו זיקרסקי",
  "Zyon Pullin": "זאיון פולין",
  "Johni Broome": "ג׳וני ברום",
  "Michael Porter Jr.": "מייקל פורטר ג׳וניור",
  "Jalen Green": "ג׳יילן גרין",
  "Terance Mann": "טרנס מאן",
  "Herb Jones": "הרב ג׳ונס",
  "Jeremiah Fears": "ג׳רמיה פירס",
  "Saddiq Bey": "סאדיק ביי",
  "Derik Queen": "דריק קווין",
  "DeAndre Jordan": "דיאנדרה ג׳ורדן",
  "Yves Missi": "איב מיסי",
  "A.J. Johnson": "איי ג׳יי ג׳ונסון",
  "Bryce McGowens": "ברייס מקגאוונס",
  "Trendon Watford": "טרנדון ווטפורד",
  "Malik Dia": "מאליק דיה",
  "Jaron Pierre Jr": "ג׳רון פייר ג׳וניור",
  "Julian Reese": "ג׳וליאן ריס",
  "OG Anunoby": "או ג׳י אנונובי",
  "Josh Hart": "ג׳וש הארט",
  "Landry Shamet": "לנדרי שאמט",
  "Jose Alvarado": "חוסה אלווראדו",
  "Pacome Dadiet": "פאקום דאדייה",
  "Andre Drummond": "אנדרה דראמונד",
  "James Wiseman": "ג׳יימס וייזמן",
  "Tyler Kolek": "טיילר קולק",
  "Dalton Knecht": "דלטון קנקט",
  "Jaden Akins": "ג׳יידן אקינס",
  "Tyler Nickel": "טיילר ניקל",
  "Alex Caruso": "אלכס קארוסו",
  "Jaylin Williams": "ג׳יילין ויליאמס",
  "Aday Mara": "אדאי מארה",
  "Nikola Topic": "ניקולה טופיץ׳",
  "Kenrich Williams": "קנריץ׳ ויליאמס",
  "Bennett Stirtz": "בנט סטרץ",
  "Jared McCain": "ג׳ארד מקיין",
  "Nique Clifford": "ניק קליפורד",
  "Ajay Mitchell": "אייג׳יי מיטשל",
  "Josh Dix": "ג׳וש דיקס",
  "Micah Peavy": "מייקה פיווי",
  "Brooks Barnhizer": "ברוקס בארנהייזר",
  "Jalen Suggs": "ג׳יילן סאגס",
  "Wendell Carter Jr.": "וונדל קרטר ג׳וניור",
  "Anthony Black": "אנתוני בלאק",
  "Goga Bitadze": "גוגה ביטאדזה",
  "Tristan Da Silva": "טריסטן דה סילבה",
  "Jase Richardson": "ג׳ייס ריצ׳רדסון",
  "Jamal Cain": "ג׳מאל קיין",
  "Nikola Vucevic": "ניקולה ווצ׳ביץ׳",
  "Jevon Carter": "ג׳בון קרטר",
  "Kevin Porter Jr.": "קווין פורטר ג׳וניור",
  "Alex Morales": "אלכס מוראלס",
  "Colin Castleton": "קולין קאסלטון",
  "VJ Edgecombe": "וי ג׳יי אדג׳קומב",
  "Anfernee Simons": "אנפרני סיימונס",
  "Labaron Philon": "לברון פילון",
  "Dominick Barlow": "דומיניק בארלו",
  "Jabari Walker": "ג׳בארי ווקר",
  "Kentavious Caldwell-Pope": "קנטביוס קולדוול־פופ",
  "Justin Edwards": "ג׳סטין אדוארדס",
  "Adem Bona": "אדם בונה",
  "Rayan Rupert": "ראיין רופרט",
  "Caleb Love": "קיילב לאב",
  "Tacko Fall": "טאקו פול",
  "Dejounte Murray": "דז׳ונטה מארי",
  "Dillon Brooks": "דילון ברוקס",
  "Khaman Maluach": "חמאן מלואץ׳",
  "Jordan Goodwin": "ג׳ורדן גודווין",
  "Ryan Dunn": "ראיין דאן",
  "Jamaree Bouyea": "ג׳אמארי בויה",
  "Oso Ighodaro": "אוסו איגודארו",
  "Rasheer Fleming": "ראשיר פלמינג",
  "Drew Timme": "דרו טימי",
  "Duop Reath": "דואופ רית׳",
  "Pat Spencer": "פט ספנסר",
  "Robert Williams III": "רוברט ויליאמס השלישי",
  "Scoot Henderson": "סקוט הנדרסון",
  "Donovan Clingan": "דונובן קלינגן",
  "Micah Potter": "מייקה פוטר",
  "Sidy Cissoko": "סידי סיסוקו",
  "Branden Carlson": "ברנדן קרלסון",
  "Jayson Kent": "ג׳ייסון קנט",
  "Chris Youngblood": "כריס יאנגבלאד",
  "John Tonje": "ג׳ון טונייה",
  "Zach LaVine": "זאק לאבין",
  "Domantas Sabonis": "דומנטאס סאבוניס",
  "De'Andre Hunter": "דיאנדרה האנטר",
  "Malik Monk": "מאליק מונק",
  "Darius Acuff Jr": "דריוס אקאף ג׳וניור",
  "Precious Achiuwa": "פרשס אצ׳יווה",
  "Alex Karaban": "אלכס קרבאן",
  "Daeqwon Plowden": "דייקוון פלאודן",
  "Maxime Raynaud": "מקסים ריינו",
  "Dylan Cardwell": "דילן קארדוול",
  "Gabe Vincent": "גייב וינסנט",
  "Emanuel Sharpe": "עמנואל שארפ",
  "Jonathan Mogbo": "ג׳ונתן מוגבו",
  "Sean Pedulla": "שון פדולה",
  "Leaky Black": "ליקי בלאק",
  "Julian Champagnie": "ג׳וליאן שמפני",
  "Tobias Harris": "טוביאס האריס",
  "Stephon Castle": "סטפון קאסל",
  "Harrison Barnes": "הריסון בארנס",
  "Carter Bryant": "קרטר בראיינט",
  "Tarris Reed Jr": "טאריס ריד ג׳וניור",
  "Jordan McLaughlin": "ג׳ורדן מקלפלין",
  "Ja'Kobi Gillespie": "ג׳קובי גילספי",
  "Maliq Brown": "מאליק בראון",
  "David Jones-Garcia": "דיוויד ג׳ונס־גרסיה",
  "Kevin McCullar Jr": "קווין מקאלר ג׳וניור",
  "Jaren Jackson Jr.": "ג׳ארן ג׳קסון ג׳וניור",
  "Lauri Markkanen": "לאורי מארקנן",
  "Jusuf Nurkic": "יוסוף נורקיץ׳",
  "Ace Bailey": "אייס ביילי",
  "Keyonte George": "קיונטה ג׳ורג׳",
  "Jaxson Hayes": "ג׳קסון הייז",
  "Josh Okogie": "ג׳וש אוקוגי",
  "Brice Sensabaugh": "ברייס סנסבו",
  "Sviatoslav Mykhailiuk": "סביאטוסלב מיכאיליוק",
  "Mo Bamba": "מו במבה",
  "Kyle Filipowski": "קייל פיליפובסקי",
  "Isaiah Collier": "אייזיאה קולייר",
  "Cam Thomas": "קאם תומאס",
  "Harrison Ingram": "הריסון אינגרם",
  "Kobe Bufkin": "קובי באפקין",
  "Jonas Aidoo": "ג׳ונאס איידו",
  "AJ Dybantsa": "איי ג׳יי דיבנצה",
  "Alex Sarr": "אלכס סאר",
  "Bilal Coulibaly": "בילאל קוליבאלי",
  "Tre Johnson": "טרה ג׳ונסון",
  "Deandre Ayton": "דיאנדרה אייטון",
  "Tre Mann": "טרה מאן",
  "Khris Middleton": "כריס מידלטון",
  "Bub Carrington": "באב קרינגטון",
  "Will Riley": "וויל ריילי",
  "Kyshawn George": "קישון ג׳ורג׳",
  "Anthony Gill": "אנתוני גיל",
  "John Ukomadu": "ג׳ון אוקומאדו",
  "Felix Okpara": "פליקס אוקפארה",
  'Stephen Curry':'סטפן קרי סטף קרי','LeBron James':'לברון ג׳יימס','Luka Doncic':'לוקה דונצ׳יץ׳','Nikola Jokic':'ניקולה יוקיץ׳','Deni Avdija':'דני אבדיה','Giannis Antetokounmpo':'יאניס אנטטוקומפו','Kevin Durant':'קווין דוראנט','Jayson Tatum':'ג׳ייסון טייטום','Victor Wembanyama':'ויקטור וומבניאמה','Anthony Edwards':'אנתוני אדוארדס','Shai Gilgeous-Alexander':'שיי גילג׳ס אלכסנדר','James Harden':'ג׳יימס הארדן','Kyrie Irving':'קיירי אירווינג','Devin Booker':'דווין בוקר','Damian Lillard':'דמיאן לילארד','Joel Embiid':'ג׳ואל אמביד','Jimmy Butler':'ג׳ימי באטלר','Jaylen Brown':'ג׳יילן בראון','Kawhi Leonard':'קוואי לנארד','Trae Young':'טריי יאנג'};
 const aliases={
  ...namesHE,
  'Brandon Miller':'ברנדון מילר','Coby White':'קובי וייט','Immanuel Quickley':'עמנואל קוויקלי',
  'RJ Barrett':'אר ג׳יי בארט','Collin Sexton':'קולין סקסטון','Miles Bridges':'מיילס ברידג׳ס',
  'Stephen Curry':'סטף קרי','Luka Doncic':'לוקה דונצ׳יץ׳','Nikola Jokic':'ניקולה יוקיץ׳',
  'Scottie Barnes':'סקוטי בארנס','Jalen Johnson':'ג׳יילן ג׳ונסון','Luke Kennard':'לוק קנארד',
  'Austin Reaves':'אוסטין ריבס','LaMelo Ball':'לאמלו בול','Lonzo Ball':'לונזו בול',
  'Paolo Banchero':'פאולו באנקרו','Draymond Green':'דריימונד גרין','Klay Thompson':'קליי תומפסון',
  'Donovan Mitchell':'דונובן מיטשל','Jalen Brunson':'ג׳יילן ברנסון','Tyrese Haliburton':'טייריס הליברטון',
  'Tyrese Maxey':'טייריס מקסי','Karl-Anthony Towns':'קארל־אנתוני טאונס','Cade Cunningham':'קייד קנינגהאם',
  'Cooper Flagg':'קופר פלאג','Ja Morant':'ג׳ה מוראנט','Jamal Murray':'ג׳מאל מארי',
  'Chet Holmgren':'צ׳ט הולמגרן','Anthony Davis':'אנתוני דייוויס','Rudy Gobert':'רודי גובר',
  'DeMar DeRozan':'דמאר דרוזן','De’Aaron Fox':'דיארון פוקס','Chris Paul':'כריס פול',
  'Russell Westbrook':'ראסל וסטברוק','Zion Williamson':'זאיון ויליאמסון','Jalen Williams':'ג׳יילן ויליאמס',
  'Alperen Sengun':'אלפרן שנגון','Mikal Bridges':'מיקל ברידג׳ס','Franz Wagner':'פרנץ ואגנר',
  'Bam Adebayo':'באם אדבאיו','Evan Mobley':'אוון מובלי','Desmond Bane':'דזמונד ביין',
  'Pascal Siakam':'פסקל סיאקם','Julius Randle':'ג׳וליוס רנדל','Jrue Holiday':'ג׳רו הולידיי',
  'Aaron Gordon':'ארון גורדון','Darius Garland':'דריוס גרלנד','Brandon Ingram':'ברנדון אינגרם',
  'Derrick White':'דריק וייט','Kristaps Porzingis':'קריסטפס פורזינגיס','Devin Vassell':'דווין ואסל'
 };
 const names=new Map(Object.entries(aliases).map(([name,value])=>[clean(name),value]));
 const words=[
  ['PTS','נקודות','סך הנקודות שהשחקן קלע.'],['REB','ריבאונדים','כדורים חוזרים בהתקפה ובהגנה.'],
  ['AST','אסיסטים','מסירות שהובילו ישירות לסל.'],['STL','חטיפות','פעולות הגנה שהובילו להעברת הכדור ליריבה של הקבוצה התוקפת.'],
  ['BLK','חסימות','הדיפת ניסיון קליעה חוקית של שחקן יריב.'],['TOV','איבודים','אובדן החזקה בכדור לפני ניסיון קליעה.'],
  ['OREB','ריבאונד התקפה','כדור חוזר שהקבוצה הקולעת אספה אחרי החטאה שלה.'],
  ['DREB','ריבאונד הגנה','כדור חוזר שאספה הקבוצה המגינה אחרי החטאה של היריבה.'],
  ['FG%','אחוזי קליעה מהשדה','מספר הסלים מהשדה חלקי מספר הניסיונות מהשדה, באחוזים.'],
  ['3P%','אחוזי קליעה לשלוש','מספר השלשות שנקלעו חלקי מספר הניסיונות לשלוש, באחוזים.'],
  ['FT%','אחוזי קליעה מהעונשין','מספר זריקות העונשין שנקלעו מתוך כלל הניסיונות, באחוזים.'],
  ['+/−','פלוס ומינוס','הפרש הנקודות של הקבוצה בזמן שהשחקן על המגרש.'],
  ['PG','רכז','שחקן שמוביל את הכדור ומנהל את ההתקפה.'],['SG','קלע','גארד שמתמקד בדרך כלל ביצירת נקודות.'],
  ['SF','סמול פורוורד','שחקן כנף שמשלב קליעה וחדירה לסל.'],['PF','פאוור פורוורד','שחקן פנים או כנף בעמדה ארבע.'],
  ['C','סנטר','שחקן בעמדה חמש, לרוב בקרבת הסל.']
 ];
 // One insertion, deletion, substitution or adjacent transposition. Never fuzz IDs or short initials.
 function near(a,b){
  if(a.length<4||b.length<3||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&b[i]===a[i+1]&&a.slice(i+2)===b.slice(i+2));
 }
 function index(fields){
  const terms=[...new Set(fields.filter(Boolean).flatMap(x=>[x,...String(x).split(/[\s-]/)]).map(clean).filter(Boolean))];
  return q=>terms.includes(q)?4:terms.some(x=>x.startsWith(q))?3:terms.some(x=>x.includes(q))?2:terms.some(x=>near(q,x))?1:0;
 }
 function recent(history,query){
  const valid=Array.isArray(history)?history.filter(x=>typeof x==='string'&&x.length<=64):[];
  const term=String(query||'').trim().slice(0,64);
  return (clean(term)?[term,...valid.filter(x=>clean(x)!==clean(term))]:valid).slice(0,5);
 }
 function performers(box){
  const rows=new Map();
  const list=x=>Array.isArray(x)?x:[];
  for(const team of list(box?.players))for(const group of list(team?.groups))for(const p of list(group?.players)){
   const a=p?.athlete,pts=p?.stats?.PTS;
   if(p?.didNotPlay||!a?.displayName||!/^\d+$/.test(a.id)||!/^\d+$/.test(pts))continue;
   rows.set(String(a.id),{id:String(a.id),name:a.displayName,points:Number(pts),team:team.team?.abbreviation});
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points);
 }
 function segment(rows,k,n){
  const values=rows.slice(0,n*2).map(r=>r.values[k]);
  const avg=arr=>arr.length===n&&arr.every(x=>/^\d+(\.\d+)?$/.test(x))?arr.reduce((s,x)=>s+Number(x),0)/n:null;
  const current=avg(values.slice(0,n)),prior=avg(values.slice(n));
  return {current,delta:current==null||prior==null?null:current-prior};
 }
 return {clean,names,searchNames:namesHE,words,near,index,recent,performers,segment};
})();
if(typeof module!=='undefined')module.exports=Experience;

// Browser views share the existing dialog lifecycle, escaping and request cache.
function createExperience(ctx){
 const {$,bi,t,esc,matches,feed,gameDay,gameDateLabel,gameTime,dateLocal,gw,teamCode,canonicalTeam,TEAMS,arenaStart,cc,cd,skeleton,arenaGet,gameMini,courtStamp,statLabel,centerTable,playerLink,translatedName,knownPlayers,newsItems,newsTitle,languageTag,teamName,store,namesHE,teamEntries,teamLogo,rosterLine,refreshFeed,newsKey,standingKey}=ctx;
function dailyEdition(rows){
 const today=gameDay(),finals=rows.filter(g=>g.completed&&dateLocal(g.date)===today),live=rows.filter(g=>g.state==='in');
 const next=rows.find(g=>g.state==='pre'&&Date.parse(g.date)>=Date.now()&&!g.tbd&&!/POSTPONED|CANCEL|SUSPEND|DELAYED/.test(g.status));
 const ready=feed('games?date='+gameDay());
 const title=bi('היום בליגה','Today in the NBA');
 return '<header class="daily"><div><small>NBA ARENA &nbsp; / &nbsp; '+esc(gameDateLabel(gameDay()))+'</small><h2>'+title+'</h2></div>'+
  '<div class="dayFacts">'+(ready?'<button data-tab="games"><b>'+finals.length+'</b>'+bi('הסתיימו','Final')+'</button>'+
  (live.length?'<button data-arena5-live><b>'+live.length+'</b>'+bi('בשידור חי','Live')+'</button>':''):'')+
  (next?'<button data-boxscore="'+esc(next.id)+'"><b>'+esc(gameTime(next.date))+'</b>'+esc(gameDateLabel(dateLocal(next.date)))+' · '+gw('zone')+'</button>':'')+
  '<button data-51="leaders"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 16V9M9 16V2M15 16V6"/></svg>'+bi('מובילי הליגה','Leaders')+'</button></div></header>';
}
function nightDesk(rows){
 const today=gameDay(),games=rows.filter(g=>g.completed&&dateLocal(g.date)===today&&/^\d+$/.test(g.id));
 if(!games.length)return '';
 return '<section class="desk spotlight"><div><h2>'+bi('קלעי הלילה','Night scoring')+'</h2><small>ESPN · '+bi('לפי משחק','By game')+'</small></div>'+
 '<div class="nightOptions">'+games.map(g=>'<button data-night="'+esc(g.id)+'">'+g.teams.map(x=>esc(TEAMS[canonicalTeam(x.name)]?teamCode(canonicalTeam(x.name)):x.name)).join(' · ')+'</button>').join('')+'</div></section>';
}
async function scoringDesk(id){
 const g=matches().find(x=>String(x.id)===id&&x.completed);
 if(!/^\d+$/.test(id))return;
 const seq=arenaStart(bi('קלעי הלילה','Night scoring'),['night',String(id||'')]);
 cc.innerHTML=skeleton();
 try{
  const box=await arenaGet('boxscore/'+id);
  if(seq!==ctx.centerSeq||!cd.open)return;
  const rows=Experience.performers(box);
  if(!rows.length||String(box.id)!==id)throw Error();
  cc.innerHTML='<div class="nightScore">'+(g?gameMini(g):'')+'</div>'+courtStamp(box.updatedAt)+comparisonBars(rows.slice(0,5).map(p=>({...p,n:p.points})),statLabel('PTS'))+
   centerTable([bi('שחקן','Player'),bi('קבוצה','Team'),statLabel('PTS')],rows.map(p=>[playerLink({id:p.id,displayName:p.name}),esc(p.team||'—'),p.points]));
 }catch{if(seq===ctx.centerSeq)cc.innerHTML='<p role="status">'+bi('נתוני הקלעים אינם זמינים כרגע','Scoring unavailable')+'</p>'+(g?gameMini(g):'');}
}
function comparisonBars(rows,label){
 const data=rows.filter(r=>Number.isFinite(r.n)&&r.n>=0);
 if(!data.length)return '';
 const max=Math.max(1,...data.map(r=>r.n));
 return '<figure class="race"><figcaption>'+esc(label)+'</figcaption>'+data.map(r=>
  '<div><bdi>'+esc(translatedName(r.name||knownPlayers[r.id]?.name||'—',r.id))+'</bdi><i aria-hidden="true"><span style="width:'+100*r.n/max+'%"></span></i><bdi>'+r.n+'</bdi></div>').join('')+'</figure>';
}
function teamEdition(d,club,results){
 const items=newsItems().filter(x=>Array.isArray(x.teams)&&x.teams.some(y=>canonicalTeam(y)===club)).slice(0,3);
 const max=Math.max(1,...results.map(x=>Math.abs(x.margin)));
 const chart=results.length>1?'<figure class="clubChart"><figcaption>'+bi('הפרש נקודות לאורך העונה','Season scoring margins')+' · '+results.length+' '+bi('משחקים זמינים','available games')+'</figcaption>'+
  '<div dir="ltr">'+results.slice().reverse().map(g=>{
   const label=esc(gameDateLabel(dateLocal(g.date))+' · '+teamName(canonicalTeam(g.other.name))+' · '+(g.win?'+':'')+g.margin);
   return '<button data-boxscore="'+esc(g.id)+'" aria-label="'+label+'" title="'+label+'" class="'+(g.win?'win':'loss')+'"><i style="height:'+Math.abs(g.margin)*48/max+'%"></i></button>';
  }).join('')+'</div><small>'+bi('מוקדם ← מאוחר · מעל הקו ניצחון, מתחתיו הפסד','Oldest to newest · wins above, losses below')+'</small></figure>':'';
 return chart+'<div class="courtActions"><button class="btn" data-club-page="'+esc(club)+'">'+bi('לוח משחקים, חוזים ובחירות דראפט','Schedule, contracts and draft picks')+'</button></div>'+
 (items.length?'<section class="teamWire"><h3>'+bi('חדשות הקבוצה','Team news')+'</h3>'+items.map(a=>'<a href="'+esc(a.url)+'" target="_blank" rel="noopener"><bdi>'+esc(newsTitle(a))+'</bdi>'+languageTag(a)+'</a>').join('')+'</section>':'');
}
function splitForm(rows,k){
 return [5,10].map(n=>{
  const {current,delta}=Experience.segment(rows,k,n);
  if(current===null)return '';
  return '<span>'+n+' '+bi('משחקים','games')+' · <b>'+current.toFixed(1)+'</b> '+(delta===null?'':'<bdi>'+(delta>0?'+':'')+delta.toFixed(1)+'</bdi> '+bi('לעומת '+n+' הקודמים','vs previous '+n))+'</span>';
 }).join('');
}
function bindLeaders(root,data,view){
 const categories=CourtModel.list(data.categories);
 if(!categories.length){root.innerHTML=view(data);return;}
 const option=(v,title)=>'<option value="'+esc(v)+'">'+esc(title)+'</option>';
 const filter=(id,label,choices)=>'<select aria-label="'+label+'" id="'+id+'">'+option('',label)+choices+'</select>';
 root.innerHTML='<div class="statControls">'+filter('categoryFilter',bi('כל המדדים','All metrics'),categories.map((c,i)=>option(String(i),c.name)).join(''))+
  filter('clubFilter',bi('כל הקבוצות','All teams'),'')+filter('roleFilter',bi('כל העמדות','All positions'),'')+'</div><small id="filterNote"></small><div id="rankRows"></div>';
 const metric=$('categoryFilter'),team=$('clubFilter'),role=$('roleFilter'),out=$('rankRows'),note=$('filterNote');
 let rows=categories;
 function draw(){
  const result=rows.filter((c,i)=>!metric.value||i===Number(metric.value)).map(c=>({...c,players:CourtModel.list(c.players).filter(p=>(!team.value||p.club===team.value)&&(!role.value||p.role===role.value))}));
  out.innerHTML=view({...data,categories:result});
  if(metric.value)out.querySelector('details')?.setAttribute('open','');
 }
 metric.onchange=team.onchange=role.onchange=draw;
 draw();
 team.disabled=role.disabled=true;
 note.textContent=bi('טוען שיוך לקבוצות ולעמדות…','Loading roster filters…');
 arenaGet('engines/roster').then(directory=>{
  if(!out.isConnected)return;
  const names=new Map();
  for(const p of directory.players){
   const key=Experience.clean(p.name);
   names.set(key,names.has(key)?null:p);
  }
  const clubs=new Set(),positions=new Set();
  rows=categories.map(c=>({...c,players:CourtModel.list(c.players).map(p=>{
   const person=names.get(Experience.clean(p.name));
   const club=canonicalTeam(person?.team),role=person?.position;
   if(club)clubs.add(club);
   if(role)positions.add(role);
   return {...p,id:p.id||person?.id,club,role};
  })}));
  for(const club of [...clubs].sort((a,b)=>teamName(a).localeCompare(teamName(b),ctx.lang)))team.add(new Option(teamName(club),club));
  for(const pos of [...positions].sort()){
   const term=Experience.words.find(x=>x[0]===pos);
   role.add(new Option(term&&ctx.lang==='he'?term[1]+' · '+pos:pos,pos));
  }
  team.disabled=!clubs.size;role.disabled=!positions.size;
  note.textContent=bi('סינון מתוך המובילים שפורסמו לפי סגל JJNBA מ־','Published leaders filtered by JJNBA roster dated ')+directory.date+
    bi('. גם בעונות עבר השיוך לפי סגל זה. שחקנים ללא זיהוי חד־משמעי אינם נכללים בסינון.','. This roster also applies to past seasons. Unmatched players are excluded when filtering.');
 }).catch(()=>{if(out.isConnected)note.textContent=bi('שיוך לסגל אינו זמין. אפשר לסנן לפי מדד.','Roster unavailable. Metric filter still available.');});
}
async function smartFind(value){
 const seq=arenaStart(bi('חיפוש','Search'),['find',String(value||'').slice(0,64)]);
 const storage='arenaRecentQueries';
 cc.innerHTML='<input type="search" id="globalQuery" maxlength="64" autocomplete="off" aria-label="'+bi('חיפוש באתר','Search')+'" placeholder="'+esc($('siteQuery').placeholder)+'"><p id="findSource" class="muted" role="status"></p><div id="recents"></div><div id="matches"></div>';
 const field=$('globalQuery'),root=$('matches'),recent=$('recents'),sourceNote=$('findSource');
 let people=[],delay,complete=false,directoryShown;
 const lookup=(list,q,n)=>list.map(x=>[x,x.match(q)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0]);
 const clubs=Object.keys(TEAMS).map(name=>({name,match:Experience.index([name,teamCode(name),teamName(name)])}));
 const block=(title,items)=>items.length?'<section><h3>'+title+'</h3>'+items.join('')+'</section>':'';
 function current(){return seq===ctx.centerSeq&&field.isConnected;}
 function build(directory){
  if(directoryShown===directory)return;
  directoryShown=directory;
  people=CourtModel.list(directory?.players).filter(p=>p.name&&p.id).map(p=>({p,match:Experience.index([p.name,translatedName(p.name,p.id),namesHE[p.name],teamName(p.team),p.team])}));
  if(directory?.date)sourceNote.textContent=bi('סגל שמור · JJNBA · '+directory.date+' (ייתכן ששינויים אחרונים חסרים)','Saved roster · JJNBA · '+directory.date+' (recent changes may be missing)');
  else if(directory?.partial)sourceNote.textContent=bi('סגל ESPN חלקי · ייתכן שחסרים שחקנים','Partial ESPN roster · some players may be missing');
  else if(directory?.time)sourceNote.textContent=bi('סגל ESPN','ESPN roster');
  else sourceNote.textContent=bi('תוצאות ראשוניות מדוח הפציעות עד לטעינת הסגל','Initial results from the injury report while the roster loads');
 }
 function updateDirectory(){
  if(!current())return;
  const live=feed('arena/directory');
  const saved=feed('engines/roster');
  // Live results are authoritative when available. The bundled roster offers
  // immediately useful, explicitly dated coverage while the 30-team feed loads.
  if(CourtModel.list(live?.players).length)build(live);
  else if(CourtModel.list(saved?.players).length)build(saved);
  draw();
 }
 function draw(){
  if(seq!==ctx.centerSeq||!field.isConnected)return;
  const q=Experience.clean(field.value);
  const history=Experience.recent(store.get(storage,[]));
  recent.innerHTML=!q&&history.length?'<h3>'+bi('חיפושים אחרונים','Recent searches')+'</h3>'+history.map(x=>'<button data-recent="'+esc(x)+'">'+esc(x)+'</button>').join('')+'<button data-forget>'+bi('ניקוי','Clear')+'</button>':'';
  const results=lookup(clubs,q,q?5:4).map(({name})=>{
   const id=teamEntries().find(e=>canonicalTeam(e.team.displayName)===name)?.team.id||teamCode(name);
   return '<button data-arena-team="'+esc(id)+'">'+teamLogo(name)+esc(teamName(name))+'</button>';
  });
  const games=q?matches().filter(g=>g.teams.some(x=>Experience.index([x.name,teamName(canonicalTeam(x.name)),TEAMS[canonicalTeam(x.name)]&&teamCode(canonicalTeam(x.name))])(q))).map(g=>'<button data-boxscore="'+esc(g.id)+'">'+esc(g.teams.map(x=>teamName(canonicalTeam(x.name))).join(' · '))+' <small>'+esc(gameDateLabel(dateLocal(g.date)))+' '+esc(g.completed?gw('final'):gameTime(g.date))+'</small></button>'):[];
  const stories=q?newsItems().filter(x=>[newsTitle(x),x.originalTitle,x.descriptionHe,...(Array.isArray(x.teams)?x.teams:[]).map(y=>teamName(canonicalTeam(y)))].some(s=>Experience.clean(s).includes(q))).slice(0,5).map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(newsTitle(x))+languageTag(x)+'</a>'):[];
  const first=lookup(people,q,q?12:4);
  const playersBlock=block(bi('שחקנים','Players'),first.map(x=>rosterLine(x.p)));
  const teamBlock=block(bi('קבוצות','Teams'),results);
  const html=(q&&first[0]?.match(q)===4&&!clubs.some(c=>c.match(q)===4)?playersBlock+teamBlock:teamBlock+playersBlock)+
   block(bi('משחקים · היום ומחר','Games · today and tomorrow'),games)+block(bi('חדשות','News'),stories);
  root.innerHTML=html||'<p role="status">'+(!complete?t('loading'):bi('לא נמצאו תוצאות במידע הזמין. נסו שם משפחה או קיצור קבוצה.','No results in available data. Try a surname or team code.'))+'</p>';
 }
 field.value=String(value||'').slice(0,64);
 field.oninput=()=>{clearTimeout(delay);delay=setTimeout(draw,90);};
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();clearTimeout(delay);draw();root.querySelector('button:not(.star),a')?.click();}};
 recent.onclick=e=>{
  if(e.target.hasAttribute('data-forget'))store.set(storage,[]);
  if(e.target.dataset.recent)field.value=e.target.dataset.recent;
  draw();field.focus();
 };
 root.addEventListener('click',e=>{
  if(e.target.closest('button,a'))store.set(storage,Experience.recent(store.get(storage,[]),field.value));
 },true);
 field.focus();
 const available=[feed('arena/directory'),feed('engines/roster')].find(d=>CourtModel.list(d?.players).length);
 build(available||{players:ctx.players.map(p=>({...p,id:p.athleteId}))});
 draw();
 // Each source can finish independently. Don't put a fast local roster, news
 // or standings behind a slow 30-roster upstream request (or vice versa).
 await Promise.allSettled([
  CourtModel.list(feed('arena/directory')?.players).length?Promise.resolve():refreshFeed('engines/roster').then(updateDirectory),
  refreshFeed('arena/directory').then(updateDirectory),
  refreshFeed(newsKey).then(draw),
  refreshFeed(standingKey).then(draw)
 ]);
 if(!current())return;
 complete=true;
 if(!directoryShown?.time&&!directoryShown?.date&&!directoryShown?.partial)sourceNote.textContent=bi('לא ניתן לטעון את הסגל · מוצגים שחקנים מדוח הפציעות בלבד','Roster unavailable · injury-report players only');
 draw();
}
function installHelp(){
   arenaStart(bi('הוספה למסך הבית','Add to Home Screen'),['install']);
   cc.innerHTML='<section class="studio"><h2>NBA ARENA</h2></section><h3>iPhone · Safari</h3><p>'+bi('בתפריט השיתוף בחרו ״הוספה למסך הבית״ ואשרו.','Share → Add to Home Screen → Add.')+'</p><h3>Android · Chrome</h3><p>'+bi('פתחו את תפריט הדפדפן ובחרו ״התקנת אפליקציה״ או ״הוספה למסך הבית״.','Open the browser menu and choose Install app or Add to Home screen.')+'</p><p>'+bi('נתונים עדכניים דורשים חיבור לרשת.','Current data requires a network connection.')+'</p>';
}
function enableExperience(){
 let install;
 window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();install=e;
  const b=$('installArena');if(b)b.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{install=null;const b=$('installArena');if(b)b.hidden=true;});
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.night)scoringDesk(b.dataset.night);
  if(b.id==='installArena'){
   if(install){
    const prompt=install;install=null;
    try{await prompt.prompt();await prompt.userChoice;return;}catch{}
   }
   installHelp();
  }
 });
}
 return {dailyEdition,nightDesk,comparisonBars,teamEdition,splitForm,bindLeaders,smartFind,scoringDesk,installHelp,enableExperience};
}
