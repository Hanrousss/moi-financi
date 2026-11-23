// Generic cookbook templates, not a personal meal plan. Prices and goals are unset.
const STARTER_FOOD_PRODUCTS=[
  {
    "key": "egg",
    "name": "Яйца",
    "unit": "g",
    "nutrition": {
      "kcal": 143,
      "protein": 12.6,
      "fat": 9.5,
      "carbs": 0.7
    },
    "pack": 500
  },
  {
    "key": "chicken",
    "name": "Куриное филе",
    "unit": "g",
    "nutrition": {
      "kcal": 113,
      "protein": 23.6,
      "fat": 1.9,
      "carbs": 0
    },
    "pack": 500
  },
  {
    "key": "beef",
    "name": "Говядина нежирная без кости",
    "unit": "g",
    "nutrition": {
      "kcal": 158,
      "protein": 21,
      "fat": 8,
      "carbs": 0
    },
    "pack": 500
  },
  {
    "key": "mince",
    "name": "Фарш птицы, около 8% жира",
    "unit": "g",
    "nutrition": {
      "kcal": 152,
      "protein": 20,
      "fat": 8,
      "carbs": 0
    },
    "pack": 400
  },
  {
    "key": "ham",
    "name": "Ветчина",
    "unit": "g",
    "nutrition": {
      "kcal": 120,
      "protein": 18,
      "fat": 4,
      "carbs": 2
    },
    "pack": 150
  },
  {
    "key": "cheese",
    "name": "Сыр полутвёрдый",
    "unit": "g",
    "nutrition": {
      "kcal": 350,
      "protein": 25,
      "fat": 27,
      "carbs": 0
    },
    "pack": 200
  },
  {
    "key": "milk",
    "name": "Молоко 2.5%",
    "unit": "ml",
    "nutrition": {
      "kcal": 53,
      "protein": 2.8,
      "fat": 2.5,
      "carbs": 4.7
    },
    "pack": 1000
  },
  {
    "key": "cottage",
    "name": "Творог рассыпчатый 5%",
    "unit": "g",
    "nutrition": {
      "kcal": 117,
      "protein": 16.5,
      "fat": 5,
      "carbs": 1.5
    },
    "pack": 500
  },
  {
    "key": "yogurt",
    "name": "Йогурт натуральный 2%",
    "unit": "g",
    "nutrition": {
      "kcal": 66.8,
      "protein": 8,
      "fat": 2,
      "carbs": 4.2
    },
    "pack": 250
  },
  {
    "key": "lavash",
    "name": "Лаваш тонкий",
    "unit": "g",
    "nutrition": {
      "kcal": 280,
      "protein": 8,
      "fat": 1,
      "carbs": 58
    },
    "pack": 300
  },
  {
    "key": "bread",
    "name": "Хлеб для тостов",
    "unit": "g",
    "nutrition": {
      "kcal": 240,
      "protein": 8,
      "fat": 3,
      "carbs": 45
    },
    "pack": 300
  },
  {
    "key": "rice",
    "name": "Рис",
    "unit": "g",
    "nutrition": {
      "kcal": 350,
      "protein": 7,
      "fat": 1,
      "carbs": 78
    },
    "pack": 800
  },
  {
    "key": "pasta",
    "name": "Макароны",
    "unit": "g",
    "nutrition": {
      "kcal": 350,
      "protein": 12,
      "fat": 1.5,
      "carbs": 71
    },
    "pack": 450
  },
  {
    "key": "noodles",
    "name": "Лапша пшеничная без приправ",
    "unit": "g",
    "nutrition": {
      "kcal": 350,
      "protein": 12,
      "fat": 1.5,
      "carbs": 71
    },
    "pack": 450
  },
  {
    "key": "flour",
    "name": "Мука",
    "unit": "g",
    "nutrition": {
      "kcal": 334,
      "protein": 10,
      "fat": 1,
      "carbs": 70
    },
    "pack": 1000
  },
  {
    "key": "sugar",
    "name": "Сахар",
    "unit": "g",
    "nutrition": {
      "kcal": 400,
      "protein": 0,
      "fat": 0,
      "carbs": 100
    },
    "pack": 500
  },
  {
    "key": "oil",
    "name": "Масло растительное",
    "unit": "g",
    "nutrition": {
      "kcal": 900,
      "protein": 0,
      "fat": 100,
      "carbs": 0
    },
    "pack": 460
  },
  {
    "key": "soy",
    "name": "Соевый соус SanBonsai классический",
    "unit": "g",
    "nutrition": {
      "kcal": 55,
      "protein": 3.5,
      "fat": 0,
      "carbs": 10
    },
    "pack": 250
  },
  {
    "key": "passata",
    "name": "Томаты протёртые без масла",
    "unit": "g",
    "nutrition": {
      "kcal": 30,
      "protein": 1.5,
      "fat": 0.2,
      "carbs": 5
    },
    "pack": 500
  },
  {
    "key": "mushrooms",
    "name": "Шампиньоны",
    "unit": "g",
    "nutrition": {
      "kcal": 22,
      "protein": 3.1,
      "fat": 0.3,
      "carbs": 3.3
    },
    "pack": 400
  },
  {
    "key": "cucumber",
    "name": "Огурцы",
    "unit": "g",
    "nutrition": {
      "kcal": 15,
      "protein": 0.7,
      "fat": 0.1,
      "carbs": 3
    },
    "pack": 1000
  },
  {
    "key": "tomato",
    "name": "Помидоры",
    "unit": "g",
    "nutrition": {
      "kcal": 20,
      "protein": 1,
      "fat": 0.2,
      "carbs": 3
    },
    "pack": 1000
  },
  {
    "key": "cabbage",
    "name": "Капуста белокочанная",
    "unit": "g",
    "nutrition": {
      "kcal": 25,
      "protein": 1.3,
      "fat": 0.1,
      "carbs": 5.8
    },
    "pack": 1000
  },
  {
    "key": "carrot",
    "name": "Морковь",
    "unit": "g",
    "nutrition": {
      "kcal": 40,
      "protein": 1,
      "fat": 0.2,
      "carbs": 9
    },
    "pack": 500
  },
  {
    "key": "onion",
    "name": "Лук репчатый",
    "unit": "g",
    "nutrition": {
      "kcal": 40,
      "protein": 1.1,
      "fat": 0.1,
      "carbs": 9
    },
    "pack": 500
  },
  {
    "key": "potato",
    "name": "Картофель",
    "unit": "g",
    "nutrition": {
      "kcal": 77,
      "protein": 2,
      "fat": 0.1,
      "carbs": 17
    },
    "pack": 1000
  },
  {
    "key": "apple",
    "name": "Яблоки",
    "unit": "g",
    "nutrition": {
      "kcal": 52,
      "protein": 0.3,
      "fat": 0.2,
      "carbs": 14
    },
    "pack": 1000
  },
  {
    "key": "berries",
    "name": "Ягоды замороженные",
    "unit": "g",
    "nutrition": {
      "kcal": 45,
      "protein": 0.8,
      "fat": 0.4,
      "carbs": 9
    },
    "pack": 300
  },
  {
    "key": "garlic",
    "name": "Чеснок",
    "unit": "g",
    "nutrition": {
      "kcal": 149,
      "protein": 6.4,
      "fat": 0.5,
      "carbs": 33
    },
    "pack": 100
  },
  {
    "key": "ginger",
    "name": "Имбирь",
    "unit": "g",
    "nutrition": {
      "kcal": 80,
      "protein": 1.8,
      "fat": 0.8,
      "carbs": 18
    },
    "pack": 100
  },
  {
    "key": "coffee",
    "name": "Кофе молотый",
    "unit": "g",
    "nutrition": {
      "kcal": 0,
      "protein": 0,
      "fat": 0,
      "carbs": 0
    },
    "pack": 250
  },
  {
    "key": "oats",
    "name": "Хлопья овсяные",
    "unit": "g",
    "nutrition": {
      "kcal": 370,
      "protein": 13,
      "fat": 7,
      "carbs": 62
    },
    "pack": 500
  },
  {
    "key": "broccoli",
    "name": "Брокколи замороженная",
    "unit": "g",
    "nutrition": {
      "kcal": 34,
      "protein": 2.8,
      "fat": 0.4,
      "carbs": 5
    },
    "pack": 400
  },
  {
    "key": "banana",
    "name": "Банан без кожуры",
    "unit": "g",
    "nutrition": {
      "kcal": 89,
      "protein": 1.1,
      "fat": 0.3,
      "carbs": 22.8
    },
    "pack": 1000
  },
  {
    "key": "peanut",
    "name": "Арахисовая паста без сахара",
    "unit": "g",
    "nutrition": {
      "kcal": 588,
      "protein": 25,
      "fat": 50,
      "carbs": 20
    },
    "pack": 300
  },
  {
    "key": "cocoa",
    "name": "Какао-порошок без сахара",
    "unit": "g",
    "nutrition": {
      "kcal": 289,
      "protein": 24,
      "fat": 15,
      "carbs": 10
    },
    "pack": 100
  },
  {
    "key": "chickpeas",
    "name": "Нут консервированный без жидкости",
    "unit": "g",
    "nutrition": {
      "kcal": 120,
      "protein": 6.4,
      "fat": 2.2,
      "carbs": 18.4
    },
    "pack": 240
  },
  {
    "key": "tea",
    "name": "Чай чёрный, сухой для заваривания",
    "unit": "g",
    "nutrition": {
      "kcal": 0,
      "protein": 0,
      "fat": 0,
      "carbs": 0
    },
    "pack": 100
  },
  {
    "key": "pear",
    "name": "Груша",
    "unit": "g",
    "nutrition": {
      "kcal": 57,
      "protein": 0.4,
      "fat": 0.1,
      "carbs": 15.2
    },
    "pack": 1000
  },
  {
    "key": "cinnamon",
    "name": "Корица молотая",
    "unit": "g",
    "nutrition": {
      "kcal": 247,
      "protein": 4,
      "fat": 1.2,
      "carbs": 27.5
    },
    "pack": 20
  },
  {
    "key": "starch",
    "name": "Крахмал кукурузный",
    "unit": "g",
    "nutrition": {
      "kcal": 381,
      "protein": 0.3,
      "fat": 0.1,
      "carbs": 91
    },
    "pack": 200
  }
];
const STARTER_FOOD_RECIPES=[
  {
    "key": "b1",
    "title": "Хрустящий лаваш с ветчиной, сыром и яйцом",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "lavash",
        "quantity": 45
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "ham",
        "quantity": 40
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Приготовить яйцо на учтённом масле. Завернуть в лаваш с ветчиной и сыром, прогреть на сухой сковороде. Помидор подать рядом.",
    "minutes": 8
  },
  {
    "key": "b2",
    "title": "Сырники с ягодами и йогуртом",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 150
      },
      {
        "productKey": "egg",
        "quantity": 25
      },
      {
        "productKey": "flour",
        "quantity": 25
      },
      {
        "productKey": "sugar",
        "quantity": 5
      },
      {
        "productKey": "oil",
        "quantity": 5
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "berries",
        "quantity": 70
      }
    ],
    "instructions": "На две порции: творог 300 г, одно яйцо, мука 50 г, сахар 10 г. Сформировать сырники и обжарить на антипригарной сковороде с 8 г масла на всю партию до полной готовности. Подать с йогуртом и ягодами. Заморозить без добавок.",
    "minutes": 25
  },
  {
    "key": "b3",
    "title": "Омлет с грибами и сыром на тосте",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "mushrooms",
        "quantity": 80
      },
      {
        "productKey": "cheese",
        "quantity": 15
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "tomato",
        "quantity": 100
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Прогреть заранее приготовленные грибы, добавить два яйца и сыр. Подать на тосте со свежим помидором.",
    "minutes": 8
  },
  {
    "key": "b4",
    "title": "Рис с яйцом, курицей и огурцом",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "rice",
        "quantity": 40
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "chicken",
        "quantity": 80
      },
      {
        "productKey": "cucumber",
        "quantity": 100
      },
      {
        "productKey": "soy",
        "quantity": 10
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Готовые рис и курицу прогреть с яйцом на учтённом масле. Добавить соевый соус. Огурец подать свежим.",
    "minutes": 10
  },
  {
    "key": "b5",
    "title": "Тосты с солёным творогом и ветчиной",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 130
      },
      {
        "productKey": "bread",
        "quantity": 60
      },
      {
        "productKey": "ham",
        "quantity": 40
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      }
    ],
    "instructions": "Смешать творог с солью, сухим чесноком и небольшим количеством воды до намазки. Намазать тосты, добавить ветчину и огурец. Без масла.",
    "minutes": 5
  },
  {
    "key": "b6",
    "title": "Картофельная сковородка с яйцами и сыром",
    "meal": "breakfast",
    "ingredients": [
      {
        "productKey": "potato",
        "quantity": 150
      },
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Готовый картофель подрумянить на учтённом масле, добавить яйца и сыр. Помидоры подать свежими.",
    "minutes": 10
  },
  {
    "key": "l1",
    "title": "Курица терияки с рисом и огурцом",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 150
      },
      {
        "productKey": "rice",
        "quantity": 45
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "carrot",
        "quantity": 50
      },
      {
        "productKey": "soy",
        "quantity": 15
      },
      {
        "productKey": "sugar",
        "quantity": 5
      },
      {
        "productKey": "oil",
        "quantity": 5
      },
      {
        "productKey": "garlic",
        "quantity": 5
      },
      {
        "productKey": "ginger",
        "quantity": 5
      }
    ],
    "instructions": "Курицу приготовить с маслом, чесноком и имбирём. Добавить соевый соус, сахар и немного воды, слегка уварить. Подать с рисом, огурцом и морковью. Это домашний соус терияки без цитрусов.",
    "minutes": 20
  },
  {
    "key": "l2",
    "title": "Суп с говядиной, лапшой, грибами и яйцом",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "beef",
        "quantity": 160
      },
      {
        "productKey": "noodles",
        "quantity": 35
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "mushrooms",
        "quantity": 50
      },
      {
        "productKey": "carrot",
        "quantity": 30
      },
      {
        "productKey": "onion",
        "quantity": 20
      },
      {
        "productKey": "soy",
        "quantity": 10
      },
      {
        "productKey": "ginger",
        "quantity": 5
      }
    ],
    "instructions": "Говядину сварить до мягкости. В порцию бульона с мясом добавить грибы, морковь, лук, имбирь и соевый соус. Лапшу и яйцо добавлять перед едой. Для заморозки хранить основу супа отдельно от лапши и яйца.",
    "minutes": 120
  },
  {
    "key": "l3",
    "title": "Паста с курицей и грибами в сырном соусе",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 150
      },
      {
        "productKey": "pasta",
        "quantity": 40
      },
      {
        "productKey": "mushrooms",
        "quantity": 100
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 15
      },
      {
        "productKey": "onion",
        "quantity": 20
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Грибы и лук приготовить на масле, добавить готовую курицу и макароны. После снятия с сильного огня вмешать йогурт и сыр, немного воды от макарон. При заморозке йогурт можно добавить после разогрева.",
    "minutes": 20
  },
  {
    "key": "l4",
    "title": "Боул с говядиной, рисом и хрустящими овощами",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "beef",
        "quantity": 170
      },
      {
        "productKey": "rice",
        "quantity": 40
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "carrot",
        "quantity": 50
      },
      {
        "productKey": "soy",
        "quantity": 15
      },
      {
        "productKey": "ginger",
        "quantity": 5
      }
    ],
    "instructions": "Отварную говядину подать с рисом, свежими огурцом и морковью. Заправить соевым соусом и имбирём. Без масла.",
    "minutes": 10
  },
  {
    "key": "l5",
    "title": "Ленивые голубцы в томатном соусе",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "rice",
        "quantity": 35
      },
      {
        "productKey": "cabbage",
        "quantity": 180
      },
      {
        "productKey": "passata",
        "quantity": 100
      },
      {
        "productKey": "onion",
        "quantity": 30
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Смешать фарш, слегка отваренный рис, тонко нарезанную капусту и лук. Сформировать котлеты, залить томатами с водой и маслом, запечь до полной готовности. Йогурт добавить при еде.",
    "minutes": 45
  },
  {
    "key": "l6",
    "title": "Курица с грибами и рисом в одной сковороде",
    "meal": "lunch",
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 170
      },
      {
        "productKey": "rice",
        "quantity": 45
      },
      {
        "productKey": "mushrooms",
        "quantity": 100
      },
      {
        "productKey": "onion",
        "quantity": 30
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Курицу, грибы и лук приготовить с маслом. Добавить рис и воду, тушить до готовности риса. Йогурт добавить при подаче.",
    "minutes": 30
  },
  {
    "key": "d1",
    "title": "Домашняя шаурма с чесночным соусом",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 130
      },
      {
        "productKey": "lavash",
        "quantity": 45
      },
      {
        "productKey": "cucumber",
        "quantity": 100
      },
      {
        "productKey": "cabbage",
        "quantity": 80
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 15
      },
      {
        "productKey": "oil",
        "quantity": 10
      },
      {
        "productKey": "garlic",
        "quantity": 5
      }
    ],
    "instructions": "Курицу обжарить с учтённым маслом и специями. Завернуть в лаваш с огурцом, капустой, сыром и соусом из йогурта и чеснока. Прогреть на сухой сковороде. Замораживать курицу отдельно; овощи добавлять свежими.",
    "minutes": 10
  },
  {
    "key": "d2",
    "title": "Ленивая лазанья из лаваша",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "lavash",
        "quantity": 30
      },
      {
        "productKey": "passata",
        "quantity": 100
      },
      {
        "productKey": "cheese",
        "quantity": 15
      },
      {
        "productKey": "yogurt",
        "quantity": 30
      },
      {
        "productKey": "onion",
        "quantity": 20
      }
    ],
    "instructions": "Фарш и лук протушить с томатами. В форму слоями выложить мясной соус, лаваш и йогурт. Посыпать сыром и запечь. Дополнительное масло не добавлять.",
    "minutes": 35
  },
  {
    "key": "d3",
    "title": "Картофель с мясной начинкой, грибами и сыром",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "potato",
        "quantity": 160
      },
      {
        "productKey": "mince",
        "quantity": 140
      },
      {
        "productKey": "mushrooms",
        "quantity": 80
      },
      {
        "productKey": "cheese",
        "quantity": 10
      },
      {
        "productKey": "onion",
        "quantity": 20
      },
      {
        "productKey": "yogurt",
        "quantity": 30
      },
      {
        "productKey": "oil",
        "quantity": 2
      }
    ],
    "instructions": "Картофель запечь до мягкости. Начинку из фарша, грибов и лука приготовить с учтённым маслом, выложить на картофель, добавить сыр и запечь. Йогурт подать как соус.",
    "minutes": 50
  },
  {
    "key": "d4",
    "title": "Курица с брокколи в чесночном соусе и рисом",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 170
      },
      {
        "productKey": "broccoli",
        "quantity": 180
      },
      {
        "productKey": "rice",
        "quantity": 40
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "oil",
        "quantity": 5
      },
      {
        "productKey": "garlic",
        "quantity": 5
      }
    ],
    "instructions": "Курицу обжарить на учтённом масле. Брокколи приготовить на пару или запечь без масла. Подать с рисом и йогуртово-чесночным соусом.",
    "minutes": 25
  },
  {
    "key": "d5",
    "title": "Тёплый салат с говядиной, картофелем и огурцом",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "beef",
        "quantity": 180
      },
      {
        "productKey": "potato",
        "quantity": 170
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "garlic",
        "quantity": 5
      }
    ],
    "instructions": "Тёплые отварные мясо и картофель смешать со свежим огурцом. Добавить соус из йогурта и чеснока. Без масла.",
    "minutes": 10
  },
  {
    "key": "d6",
    "title": "Пицца на лаваше с курицей и грибами",
    "meal": "dinner",
    "ingredients": [
      {
        "productKey": "lavash",
        "quantity": 45
      },
      {
        "productKey": "chicken",
        "quantity": 150
      },
      {
        "productKey": "mushrooms",
        "quantity": 80
      },
      {
        "productKey": "passata",
        "quantity": 70
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "oil",
        "quantity": 5
      }
    ],
    "instructions": "Лаваш смазать протёртыми томатами, добавить приготовленную курицу, грибы и сыр. Запечь до расплавления сыра. Масло учтено для приготовления начинки.",
    "minutes": 15
  },
  {
    "key": "coffee",
    "title": "Кофе с молоком",
    "meal": "drink",
    "ingredients": [
      {
        "productKey": "milk",
        "quantity": 100
      },
      {
        "productKey": "coffee",
        "quantity": 8
      }
    ],
    "instructions": "Добавить молоко в готовый кофе. Количество молока можно изменить в составе блюда.",
    "minutes": 0
  },
  {
    "key": "snack",
    "title": "Яблоко с сыром",
    "meal": "snack",
    "ingredients": [
      {
        "productKey": "apple",
        "quantity": 150
      },
      {
        "productKey": "cheese",
        "quantity": 10
      }
    ],
    "instructions": "Можно разделить между кофейными паузами. Сладкое не обязательно.",
    "minutes": 0
  }
];
// Cooking reference: https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures
// Cooking reference: https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures
const EXPANDED_FOOD_RECIPES=[
  {
    "key": "b7",
    "title": "Яичница-болтунья с ветчиной и сыром",
    "meal": "breakfast",
    "minutes": 10,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "ham",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Нарезать ветчину и помидор. На учтённом масле прогреть ветчину, добавить взбитые яйца и помешивать до полного схватывания. Посыпать сыром. Подать с хлебом и помидором."
  },
  {
    "key": "b8",
    "title": "Творожная миска с йогуртом и ягодами",
    "meal": "breakfast",
    "minutes": 5,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 180
      },
      {
        "productKey": "yogurt",
        "quantity": 80
      },
      {
        "productKey": "berries",
        "quantity": 100
      },
      {
        "productKey": "apple",
        "quantity": 100
      }
    ],
    "instructions": "Смешать творог с йогуртом. Добавить размороженные ягоды и нарезанное яблоко. Это холодный завтрак, готовить на плите не нужно."
  },
  {
    "key": "b9",
    "title": "Горячие тосты с сыром и помидором",
    "meal": "breakfast",
    "minutes": 10,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "bread",
        "quantity": 60
      },
      {
        "productKey": "cheese",
        "quantity": 30
      },
      {
        "productKey": "cottage",
        "quantity": 100
      },
      {
        "productKey": "tomato",
        "quantity": 150
      }
    ],
    "instructions": "Растереть творог вилкой и распределить по хлебу. Сверху положить помидор и сыр. Прогреть на сухой сковороде под крышкой, пока хлеб не станет хрустящим, а сыр не расплавится."
  },
  {
    "key": "b10",
    "title": "Лаваш с творогом и огурцом",
    "meal": "breakfast",
    "minutes": 8,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "lavash",
        "quantity": 50
      },
      {
        "productKey": "cottage",
        "quantity": 150
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "garlic",
        "quantity": 3
      }
    ],
    "instructions": "Смешать творог с йогуртом, чесноком и щепоткой соли. Намазать на лаваш, добавить огурец тонкой соломкой и свернуть. Разрезать пополам; жарить не нужно."
  },
  {
    "key": "b11",
    "title": "Яичные маффины с ветчиной и грибами",
    "meal": "breakfast",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "ham",
        "quantity": 50
      },
      {
        "productKey": "mushrooms",
        "quantity": 100
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "milk",
        "quantity": 30
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "tomato",
        "quantity": 100
      }
    ],
    "instructions": "Разогреть духовку до 180 °C. Мелко нарезать ветчину и грибы. Смешать с яйцами и молоком, разлить в силиконовые формочки и посыпать сыром. Запекать до полного схватывания середины, ориентировочно 18–22 минуты. Подать с хлебом и помидором."
  },
  {
    "key": "b12",
    "title": "Картофельные оладьи с творогом",
    "meal": "breakfast",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "potato",
        "quantity": 180
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "flour",
        "quantity": 15
      },
      {
        "productKey": "cottage",
        "quantity": 100
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "cucumber",
        "quantity": 100
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Натереть картофель и хорошо отжать жидкость. Добавить яйцо, муку и соль. На учтённом масле приготовить небольшие тонкие оладьи до готовности с обеих сторон. Творог смешать с йогуртом и подать рядом с огурцом."
  },
  {
    "key": "b13",
    "title": "Творожная запеканка с яблоком",
    "meal": "breakfast",
    "minutes": 40,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 180
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "apple",
        "quantity": 150
      },
      {
        "productKey": "flour",
        "quantity": 15
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "sugar",
        "quantity": 5
      }
    ],
    "instructions": "Разогреть духовку до 180 °C. Смешать творог, яйцо, муку, сахар и йогурт. Добавить яблоко небольшими кусочками. Переложить в небольшую форму и запечь до плотной середины, ориентировочно 25–30 минут."
  },
  {
    "key": "b14",
    "title": "Овсяноблин с ветчиной и сыром",
    "meal": "breakfast",
    "minutes": 20,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "oats",
        "quantity": 35
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "milk",
        "quantity": 70
      },
      {
        "productKey": "ham",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Измельчить хлопья, смешать с яйцом и молоком и оставить на 5 минут. Испечь тонкий блин на учтённом масле до готовности. Выложить ветчину и сыр, сложить пополам и прогреть. Подать с помидором."
  },
  {
    "key": "b15",
    "title": "Запечённый картофель с творожной начинкой",
    "meal": "breakfast",
    "minutes": 45,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "potato",
        "quantity": 220
      },
      {
        "productKey": "cottage",
        "quantity": 160
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "cucumber",
        "quantity": 120
      },
      {
        "productKey": "cheese",
        "quantity": 15
      }
    ],
    "instructions": "Разрезать картофель вдоль и запечь до мягкости при 200 °C. Смешать творог с йогуртом и солью. Слегка размять середину готового картофеля, наполнить творогом и посыпать сыром. Прогреть несколько минут и подать с огурцом."
  },
  {
    "key": "b16",
    "title": "Рисовая каша с творогом и ягодами",
    "meal": "breakfast",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "rice",
        "quantity": 40
      },
      {
        "productKey": "milk",
        "quantity": 150
      },
      {
        "productKey": "cottage",
        "quantity": 150
      },
      {
        "productKey": "berries",
        "quantity": 100
      },
      {
        "productKey": "sugar",
        "quantity": 5
      }
    ],
    "instructions": "Сварить рис на молоке с добавлением воды до мягкости, регулярно помешивая. Прогреть ягоды отдельно. Снять кашу с огня, вмешать творог и сахар. Выложить в миску и добавить ягоды. Вес риса указан сухим."
  },
  {
    "key": "l7",
    "title": "Кесадилья с ветчиной и сыром",
    "meal": "lunch",
    "minutes": 12,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "lavash",
        "quantity": 60
      },
      {
        "productKey": "ham",
        "quantity": 80
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      }
    ],
    "instructions": "На половину лаваша выложить ветчину и сыр, сложить пополам. Прогреть с двух сторон на сухой сковороде до расплавления сыра. Нарезать треугольниками, подать с помидором и йогуртом."
  },
  {
    "key": "l8",
    "title": "Острый суп с яйцом и лапшой",
    "meal": "lunch",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "noodles",
        "quantity": 50
      },
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "mushrooms",
        "quantity": 100
      },
      {
        "productKey": "carrot",
        "quantity": 50
      },
      {
        "productKey": "soy",
        "quantity": 15
      },
      {
        "productKey": "ginger",
        "quantity": 5
      },
      {
        "productKey": "garlic",
        "quantity": 3
      }
    ],
    "instructions": "Нарезать грибы и морковь тонко. Проварить их с имбирём и чесноком в воде, добавить лапшу и соевый соус. Влить взбитые яйца, перемешать и довести до полного схватывания. По желанию добавить чили. Вес лапши указан сухим."
  },
  {
    "key": "l9",
    "title": "Творожный боул с яйцом и овощами",
    "meal": "lunch",
    "minutes": 12,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 180
      },
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "tomato",
        "quantity": 150
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Приготовить яйца на учтённом масле до полной готовности. Выложить в миску творог и нарезанные овощи, посолить. Добавить яйца и подать с хлебом. Творог здесь несладкий, без масла в заправке."
  },
  {
    "key": "l10",
    "title": "Сковорода из яиц, брокколи и ветчины",
    "meal": "lunch",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "broccoli",
        "quantity": 180
      },
      {
        "productKey": "ham",
        "quantity": 70
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Брокколи прогреть до мягкости в микроволновке с небольшим количеством воды. На учтённом масле прогреть ветчину, добавить брокколи и яйца. Готовить под крышкой до полного схватывания яиц, посыпать сыром. Подать с хлебом."
  },
  {
    "key": "l11",
    "title": "Куриные фрикадельки с рисом",
    "meal": "lunch",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "mince",
        "quantity": 160
      },
      {
        "productKey": "rice",
        "quantity": 45
      },
      {
        "productKey": "passata",
        "quantity": 150
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "carrot",
        "quantity": 80
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Поставить вариться рис. На учтённом масле прогреть нарезанные лук и морковь, добавить протёртые томаты и воду. Из фарша сформировать небольшие фрикадельки и потушить в соусе до готовности. Внутри фарша птицы должно быть не менее 74 °C. Подать с рисом; его вес указан сухим."
  },
  {
    "key": "l12",
    "title": "Куриный суп с овощами и рисом",
    "meal": "lunch",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 170
      },
      {
        "productKey": "rice",
        "quantity": 35
      },
      {
        "productKey": "carrot",
        "quantity": 60
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "potato",
        "quantity": 100
      },
      {
        "productKey": "cabbage",
        "quantity": 100
      }
    ],
    "instructions": "Нарезать курицу и овощи небольшими кусочками. В кипящей воде проварить курицу, затем добавить рис и овощи и готовить до их мягкости. Курицу довести как минимум до 74 °C внутри. Посолить, по желанию добавить сухие специи. Вес мяса и овощей указан до приготовления, риса — сухим."
  },
  {
    "key": "l13",
    "title": "Макароны по-флотски с фаршем птицы",
    "meal": "lunch",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "pasta",
        "quantity": 60
      },
      {
        "productKey": "mince",
        "quantity": 160
      },
      {
        "productKey": "onion",
        "quantity": 50
      },
      {
        "productKey": "passata",
        "quantity": 100
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Отварить макароны. На учтённом масле приготовить лук с фаршем, разбивая комочки. Добавить томаты и немного воды от макарон. Готовить фарш птицы до температуры не менее 74 °C внутри. Соединить с макаронами; их вес указан сухим."
  },
  {
    "key": "l14",
    "title": "Куриные рулетики с сыром и салатом",
    "meal": "lunch",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 180
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "cabbage",
        "quantity": 160
      },
      {
        "productKey": "carrot",
        "quantity": 60
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "bread",
        "quantity": 35
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Разрезать филе на тонкие пласты, положить внутрь сыр и свернуть рулетиками. Смазать учтённым маслом и запечь при 190 °C до готовности: курица должна достигнуть 74 °C внутри. Нашинковать капусту и морковь, заправить йогуртом без масла. Подать с хлебом."
  },
  {
    "key": "l15",
    "title": "Помидоры с фаршем и рисом в духовке",
    "meal": "lunch",
    "minutes": 40,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "tomato",
        "quantity": 300
      },
      {
        "productKey": "mince",
        "quantity": 160
      },
      {
        "productKey": "rice",
        "quantity": 35
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Рис слегка отварить. Срезать верхушки помидоров, вынуть мякоть и смешать её с луком, рисом и фаршем. Наполнить помидоры, смазать учтённым маслом и запечь при 190 °C до готовности начинки. Фарш птицы внутри должен достигнуть 74 °C. Посыпать сыром в конце; вес риса указан сухим."
  },
  {
    "key": "l16",
    "title": "Говядина с брокколи и лапшой",
    "meal": "lunch",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "beef",
        "quantity": 160
      },
      {
        "productKey": "noodles",
        "quantity": 55
      },
      {
        "productKey": "broccoli",
        "quantity": 180
      },
      {
        "productKey": "soy",
        "quantity": 15
      },
      {
        "productKey": "ginger",
        "quantity": 5
      },
      {
        "productKey": "garlic",
        "quantity": 3
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Отварить лапшу и отдельно прогреть брокколи. Говядину нарезать тонкими полосками и приготовить на учтённом масле с имбирём и чесноком до готовности. Добавить соевый соус, брокколи и лапшу и прогреть вместе. Вес лапши указан сухим, мяса — до приготовления."
  },
  {
    "key": "d7",
    "title": "Омлет с брокколи и творогом",
    "meal": "dinner",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "cottage",
        "quantity": 130
      },
      {
        "productKey": "broccoli",
        "quantity": 180
      },
      {
        "productKey": "bread",
        "quantity": 30
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Брокколи прогреть с небольшим количеством воды до мягкости. Яйца размешать с творогом. На учтённом масле соединить с брокколи и готовить под крышкой до полного схватывания. Подать с хлебом."
  },
  {
    "key": "d8",
    "title": "Тёплый салат с грибами и ветчиной",
    "meal": "dinner",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "mushrooms",
        "quantity": 180
      },
      {
        "productKey": "ham",
        "quantity": 100
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "bread",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "На учтённом масле быстро приготовить нарезанные шампиньоны, прогреть с ветчиной. Соединить с огурцом, добавить сыр и йогурт. Больше масла в заправку не добавлять. Подать тёплым с хлебом."
  },
  {
    "key": "d9",
    "title": "Паста с творожным соусом и помидорами",
    "meal": "dinner",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "pasta",
        "quantity": 60
      },
      {
        "productKey": "cottage",
        "quantity": 160
      },
      {
        "productKey": "tomato",
        "quantity": 180
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "garlic",
        "quantity": 3
      }
    ],
    "instructions": "Поставить вариться макароны. Растереть творог с йогуртом, чесноком и несколькими ложками горячей воды от макарон. Помидор нарезать и прогреть на сухой сковороде с каплей воды. Соединить с готовыми макаронами и творожным соусом. Вес макарон указан сухим."
  },
  {
    "key": "d10",
    "title": "Лаваш с яйцом, капустой и сыром",
    "meal": "dinner",
    "minutes": 15,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "lavash",
        "quantity": 50
      },
      {
        "productKey": "egg",
        "quantity": 100
      },
      {
        "productKey": "cabbage",
        "quantity": 100
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "yogurt",
        "quantity": 40
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Капусту нашинковать очень тонко. На учтённом масле прогреть её с яйцами до полного схватывания. Переложить начинку в лаваш, добавить сыр и йогурт, сложить и слегка подрумянить на сухой сковороде."
  },
  {
    "key": "d11",
    "title": "Курица в йогурте с картофелем",
    "meal": "dinner",
    "minutes": 45,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 180
      },
      {
        "productKey": "yogurt",
        "quantity": 80
      },
      {
        "productKey": "garlic",
        "quantity": 5
      },
      {
        "productKey": "potato",
        "quantity": 220
      },
      {
        "productKey": "cucumber",
        "quantity": 150
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Разогреть духовку до 200 °C. Смешать курицу с йогуртом, чесноком и солью. Картофель нарезать дольками и перемешать с учтённым маслом. Запечь до мягкости картофеля и готовности курицы: не менее 74 °C внутри мяса. Подать с огурцом."
  },
  {
    "key": "d12",
    "title": "Капустные конвертики с фаршем",
    "meal": "dinner",
    "minutes": 45,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cabbage",
        "quantity": 240
      },
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "rice",
        "quantity": 30
      },
      {
        "productKey": "passata",
        "quantity": 150
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "carrot",
        "quantity": 60
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Размягчить капустные листья в кипящей воде и слегка отварить рис. Соединить фарш с рисом и частью лука, завернуть в листья. Остальной лук с морковью прогреть на учтённом масле, добавить томаты и воду. Потушить конвертики под крышкой до готовности фарша птицы, не менее 74 °C внутри начинки. Рис взвешен сухим."
  },
  {
    "key": "d13",
    "title": "Курица с брокколи и сыром в духовке",
    "meal": "dinner",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "chicken",
        "quantity": 180
      },
      {
        "productKey": "broccoli",
        "quantity": 220
      },
      {
        "productKey": "yogurt",
        "quantity": 80
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "bread",
        "quantity": 40
      }
    ],
    "instructions": "Разогреть духовку до 190 °C. Небольшие кусочки курицы и прогретую брокколи выложить в форму. Полить йогуртом с солью и посыпать сыром. Запечь до готовности курицы: не менее 74 °C внутри. Подать с хлебом."
  },
  {
    "key": "d14",
    "title": "Картофельная запеканка с фаршем птицы",
    "meal": "dinner",
    "minutes": 45,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "potato",
        "quantity": 220
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "carrot",
        "quantity": 80
      },
      {
        "productKey": "milk",
        "quantity": 70
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Отварить картофель и размять с молоком. Параллельно на учтённом масле приготовить лук, морковь и фарш птицы до температуры не менее 74 °C внутри. Выложить в форму, покрыть пюре, посыпать сыром и запечь до румяной верхушки."
  },
  {
    "key": "d15",
    "title": "Куриные котлеты с овсянкой и салатом",
    "meal": "dinner",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "oats",
        "quantity": 25
      },
      {
        "productKey": "egg",
        "quantity": 30
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "cabbage",
        "quantity": 160
      },
      {
        "productKey": "carrot",
        "quantity": 60
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Смешать фарш, хлопья, яйцо и мелко нарезанный лук, оставить на 5 минут. Сформировать небольшие плоские котлеты и приготовить на учтённом масле до температуры не менее 74 °C внутри. Капусту с морковью нашинковать и заправить йогуртом без масла."
  },
  {
    "key": "d16",
    "title": "Рисовая запеканка с грибами и мясом",
    "meal": "dinner",
    "minutes": 45,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "rice",
        "quantity": 45
      },
      {
        "productKey": "mince",
        "quantity": 170
      },
      {
        "productKey": "mushrooms",
        "quantity": 150
      },
      {
        "productKey": "onion",
        "quantity": 40
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "oil",
        "quantity": 3
      }
    ],
    "instructions": "Рис отварить. На учтённом масле приготовить фарш птицы с луком и грибами до температуры не менее 74 °C внутри. Смешать с рисом и яйцом, переложить в форму и посыпать сыром. Запечь при 180 °C до полного схватывания яйца, ориентировочно 20 минут. Вес риса указан сухим."
  },
  {
    "key": "s2",
    "title": "Йогурт с творогом и ягодами",
    "meal": "snack",
    "minutes": 5,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "yogurt",
        "quantity": 120
      },
      {
        "productKey": "cottage",
        "quantity": 100
      },
      {
        "productKey": "berries",
        "quantity": 70
      }
    ],
    "instructions": "Смешать творог с йогуртом до мягкого крема. Ягоды разморозить короткими импульсами в микроволновке и остудить. Выложить крем и ягоды слоями в небольшой стакан."
  },
  {
    "key": "s3",
    "title": "Яблоко с арахисовой пастой",
    "meal": "snack",
    "minutes": 5,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "apple",
        "quantity": 180
      },
      {
        "productKey": "peanut",
        "quantity": 20
      }
    ],
    "instructions": "Вымыть яблоко, удалить сердцевину и нарезать дольками. Отмерить арахисовую пасту и подать рядом: обмакивать дольки в пасту. Дополнительный сахар не нужен."
  },
  {
    "key": "s4",
    "title": "Рулетики из ветчины с сыром и огурцом",
    "meal": "snack",
    "minutes": 8,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "ham",
        "quantity": 70
      },
      {
        "productKey": "cheese",
        "quantity": 25
      },
      {
        "productKey": "cucumber",
        "quantity": 120
      }
    ],
    "instructions": "Нарезать огурец тонкими брусочками, а сыр — полосками. Разложить начинку на тонких ломтиках готовой ветчины и свернуть небольшими рулетиками. Остальной огурец подать рядом."
  },
  {
    "key": "s5",
    "title": "Шоколадный творожный крем с бананом",
    "meal": "snack",
    "minutes": 7,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 130
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "banana",
        "quantity": 90
      },
      {
        "productKey": "cocoa",
        "quantity": 5
      }
    ],
    "instructions": "Отложить несколько кружочков банана. Остальной банан размять с творогом, йогуртом и какао или быстро пробить блендером. Переложить в миску и украсить отложенным бананом."
  },
  {
    "key": "s6",
    "title": "Печёное яблоко с творогом",
    "meal": "snack",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "apple",
        "quantity": 180
      },
      {
        "productKey": "cottage",
        "quantity": 100
      },
      {
        "productKey": "yogurt",
        "quantity": 20
      },
      {
        "productKey": "cinnamon",
        "quantity": 1
      }
    ],
    "instructions": "Разогреть духовку до 190 °C. У яблока удалить сердцевину, сохранив дно. Наполнить творогом с йогуртом и корицей. Запекать до мягкости яблока, ориентировочно 18–20 минут."
  },
  {
    "key": "s7",
    "title": "Банановое овсяное печенье",
    "meal": "snack",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "banana",
        "quantity": 100
      },
      {
        "productKey": "oats",
        "quantity": 35
      },
      {
        "productKey": "cottage",
        "quantity": 60
      },
      {
        "productKey": "cinnamon",
        "quantity": 1
      }
    ],
    "instructions": "Разогреть духовку до 180 °C. Размять банан, соединить с творогом, хлопьями и корицей. Сформировать четыре маленьких плоских печенья на пергаменте. Выпекать 15–18 минут и немного остудить; вся порция учтена в КБЖУ."
  },
  {
    "key": "s8",
    "title": "Несладкие творожно-сырные маффины",
    "meal": "snack",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 100
      },
      {
        "productKey": "egg",
        "quantity": 50
      },
      {
        "productKey": "cheese",
        "quantity": 20
      },
      {
        "productKey": "flour",
        "quantity": 15
      },
      {
        "productKey": "yogurt",
        "quantity": 20
      }
    ],
    "instructions": "Разогреть духовку до 180 °C. Смешать творог, яйцо, йогурт, муку и натёртый сыр. Разложить в три небольшие силиконовые формочки. Выпекать 20–22 минуты до полного схватывания середины. В расчёте учтены все три маффина."
  },
  {
    "key": "s9",
    "title": "Хрустящий нут с йогуртовым соусом",
    "meal": "snack",
    "minutes": 40,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "chickpeas",
        "quantity": 150
      },
      {
        "productKey": "oil",
        "quantity": 3
      },
      {
        "productKey": "yogurt",
        "quantity": 60
      },
      {
        "productKey": "garlic",
        "quantity": 2
      }
    ],
    "instructions": "Разогреть духовку до 200 °C. Слить жидкость из нута, взвесить и тщательно обсушить. Перемешать с учтённым маслом и солью, запекать около 30 минут, один раз перемешав. Йогурт смешать с чесноком и подать отдельно."
  },
  {
    "key": "s10",
    "title": "Мини-запеканка с творогом и ягодами",
    "meal": "snack",
    "minutes": 30,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "cottage",
        "quantity": 130
      },
      {
        "productKey": "egg",
        "quantity": 40
      },
      {
        "productKey": "berries",
        "quantity": 70
      },
      {
        "productKey": "flour",
        "quantity": 10
      },
      {
        "productKey": "sugar",
        "quantity": 4
      }
    ],
    "instructions": "Разогреть духовку до 180 °C. Смешать творог, взвешенное взбитое яйцо, муку и сахар. Добавить ягоды и переложить в маленькую форму. Выпекать около 22 минут до плотной, полностью схватившейся середины."
  },
  {
    "key": "s11",
    "title": "Картофельные дольки с йогуртовым соусом",
    "meal": "snack",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "potato",
        "quantity": 180
      },
      {
        "productKey": "oil",
        "quantity": 3
      },
      {
        "productKey": "yogurt",
        "quantity": 70
      },
      {
        "productKey": "garlic",
        "quantity": 2
      }
    ],
    "instructions": "Разогреть духовку до 200 °C. Нарезать картофель тонкими дольками, смешать с учтённым маслом и солью. Запекать 25–30 минут до мягкости. Для соуса смешать йогурт с чесноком. Вся порция картофеля и соус входят в расчёт."
  },
  {
    "key": "t2",
    "title": "Какао на молоке",
    "meal": "drink",
    "minutes": 7,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "milk",
        "quantity": 200
      },
      {
        "productKey": "cocoa",
        "quantity": 5
      },
      {
        "productKey": "sugar",
        "quantity": 4
      }
    ],
    "instructions": "Растереть какао и сахар с парой ложек молока, чтобы не было комков. Влить остальное молоко и прогреть, помешивая, до горячего состояния. Перелить в кружку; сливки и дополнительный сахар не добавлять."
  },
  {
    "key": "t3",
    "title": "Айс-кофе с молоком",
    "meal": "drink",
    "minutes": 5,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "coffee",
        "quantity": 8
      },
      {
        "productKey": "milk",
        "quantity": 150
      }
    ],
    "instructions": "Из 8 г молотого кофе приготовить около 60 мл крепкого кофе без сахара. В стакан положить лёд, влить холодное молоко, затем кофе и перемешать. Вес кофе в составе указан сухим для списка покупок; гущу в напиток не добавлять."
  },
  {
    "key": "t4",
    "title": "Банановый смузи с йогуртом",
    "meal": "drink",
    "minutes": 5,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "banana",
        "quantity": 100
      },
      {
        "productKey": "yogurt",
        "quantity": 120
      },
      {
        "productKey": "milk",
        "quantity": 100
      }
    ],
    "instructions": "Очистить и взвесить банан. Пробить блендером с натуральным йогуртом и молоком до однородности. Если хочется менее густой напиток, добавить немного воды или льда. Вся смесь — одна порция, сахар не нужен."
  },
  {
    "key": "t5",
    "title": "Имбирный чёрный чай",
    "meal": "drink",
    "minutes": 7,
    "quick": true,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "tea",
        "quantity": 2
      },
      {
        "productKey": "ginger",
        "quantity": 5
      }
    ],
    "instructions": "Из 2 г сухого чёрного чая и 250 мл воды заварить чай без сахара. Чайные листья убрать. Имбирь очистить и мелко натереть, добавить в готовый чай и дать настояться пару минут. Пить с мелкой мякотью имбиря: она включена в расчёт."
  },
  {
    "key": "t6",
    "title": "Яблочный компот с корицей",
    "meal": "drink",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "apple",
        "quantity": 120
      },
      {
        "productKey": "cinnamon",
        "quantity": 1
      },
      {
        "productKey": "sugar",
        "quantity": 4
      }
    ],
    "instructions": "Нарезать яблоко мелкими кусочками, добавить 250 мл воды, сахар и корицу. Варить на слабом огне около 15 минут и дать настояться 5 минут. Не процеживать: выпить компот и съесть кусочки яблока, они включены в КБЖУ."
  },
  {
    "key": "t7",
    "title": "Ягодный компот",
    "meal": "drink",
    "minutes": 20,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "berries",
        "quantity": 100
      },
      {
        "productKey": "sugar",
        "quantity": 5
      }
    ],
    "instructions": "Залить ягоды 250 мл воды, добавить сахар и довести до кипения. Варить на слабом огне 10 минут, затем оставить на 5 минут. Подать вместе с ягодами и съесть их: расчёт учитывает ягоды целиком, а не только процеженную жидкость."
  },
  {
    "key": "t8",
    "title": "Грушевый напиток с имбирём",
    "meal": "drink",
    "minutes": 25,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "pear",
        "quantity": 130
      },
      {
        "productKey": "ginger",
        "quantity": 4
      }
    ],
    "instructions": "Грушу очистить от сердцевины и мелко нарезать. Добавить имбирь и 250 мл воды, варить до мягкости около 15 минут и настоять 5 минут. Размять кусочки вилкой и пить с мякотью; сахар не нужен."
  },
  {
    "key": "t9",
    "title": "Молочный коктейль с печёным яблоком",
    "meal": "drink",
    "minutes": 35,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "apple",
        "quantity": 140
      },
      {
        "productKey": "milk",
        "quantity": 180
      },
      {
        "productKey": "yogurt",
        "quantity": 50
      },
      {
        "productKey": "cinnamon",
        "quantity": 1
      }
    ],
    "instructions": "Разогреть духовку до 190 °C. Яблоко без сердцевины запечь около 20 минут и немного остудить. Пробить блендером с молоком, йогуртом и корицей. Яблоко взвешено до запекания; вся мякоть остаётся в напитке."
  },
  {
    "key": "t10",
    "title": "Овсяное какао",
    "meal": "drink",
    "minutes": 20,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "milk",
        "quantity": 200
      },
      {
        "productKey": "oats",
        "quantity": 10
      },
      {
        "productKey": "cocoa",
        "quantity": 5
      },
      {
        "productKey": "sugar",
        "quantity": 3
      }
    ],
    "instructions": "Хлопья залить молоком и варить на слабом огне около 10 минут. Добавить какао и сахар, тщательно размешать и прогреть ещё несколько минут. Пробить блендером и дать немного остыть. Не процеживать: хлопья включены в КБЖУ."
  },
  {
    "key": "t11",
    "title": "Ягодный кисель",
    "meal": "drink",
    "minutes": 20,
    "quick": false,
    "catalogVersion": 2,
    "ingredients": [
      {
        "productKey": "berries",
        "quantity": 100
      },
      {
        "productKey": "starch",
        "quantity": 8
      },
      {
        "productKey": "sugar",
        "quantity": 5
      }
    ],
    "instructions": "Ягоды и сахар проварить в 230 мл воды около 10 минут. Крахмал развести отдельно в 20 мл холодной воды, тонкой струйкой влить при помешивании и прогреть до лёгкого загустения. Немного остудить. Не процеживать, вся ягодная мякоть входит в расчёт."
  }
];
export function ensureNutritionStarters(data){
 const installed=Number.isInteger(data.starterLibraryVersion)?data.starterLibraryVersion:0;
 if(installed>=2)return false;
 const meals=new Set(data.recipes.map(recipe=>recipe.meal));
 const baseline=installed<1?STARTER_FOOD_RECIPES.filter(recipe=>!meals.has(recipe.meal)):[];
 const alreadyAdded=new Set(data.recipes.map(recipe=>recipe.libraryKey).filter(Boolean));
 const templates=[...baseline,...EXPANDED_FOOD_RECIPES.filter(recipe=>!alreadyAdded.has(recipe.key))];
 if(!templates.length){data.starterLibraryVersion=2;return false;}
 const needed=new Set(templates.flatMap(recipe=>recipe.ingredients.map(i=>i.productKey)));
 const ids=new Set(data.products.map(p=>p.id)),productMap=new Map();
 for(const product of STARTER_FOOD_PRODUCTS.filter(product=>needed.has(product.key))){
  const existing=data.products.find(p=>p.unit===product.unit&&p.name.trim().toLocaleLowerCase('ru')===product.name.toLocaleLowerCase('ru'));
  if(existing){productMap.set(product.key,existing.id);continue;}
  let id='starter-product-'+product.key,index=2;while(ids.has(id))id='starter-product-'+product.key+'-'+index++;
  ids.add(id);productMap.set(product.key,id);
  data.products.push({id,name:product.name,unit:product.unit,nutrition:{...product.nutrition},price:{quantity:product.pack,purchaseStep:product.pack,byn:null,status:'estimate',date:'',source:''},note:'Справочные КБЖУ и типовая упаковка. Можно уточнить по своему продукту.'});
 }
 for(const recipe of templates){
  let recipeId='starter-recipe-'+recipe.key,index=2;while(data.recipes.some(r=>r.id===recipeId))recipeId='starter-recipe-'+recipe.key+'-'+index++;
  data.recipes.push({id:recipeId,libraryKey:recipe.key,quick:recipe.quick===true,sketchKey:recipe.key,title:recipe.title,meal:recipe.meal,portions:1,ingredients:recipe.ingredients.map(i=>({productId:productMap.get(i.productKey),quantity:i.quantity})),instructions:recipe.instructions,minutes:recipe.minutes??null,notes:'Шаблон блюда. КБЖУ рассчитаны по справочным значениям продуктов; время приготовления ориентировочное.',draft:true});
 }
 data.starterLibraryVersion=2;return true;
}
