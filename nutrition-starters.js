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
export function ensureNutritionStarters(data){
 if(Number.isInteger(data.starterLibraryVersion)&&data.starterLibraryVersion>=1)return false;
 const meals=new Set(data.recipes.map(recipe=>recipe.meal));
 const templates=STARTER_FOOD_RECIPES.filter(recipe=>!meals.has(recipe.meal));
 if(!templates.length){data.starterLibraryVersion=1;return false;}
 const needed=new Set(templates.flatMap(recipe=>recipe.ingredients.map(i=>i.productKey)));
 const ids=new Set(data.products.map(p=>p.id)),productMap=new Map();
 for(const product of STARTER_FOOD_PRODUCTS.filter(product=>needed.has(product.key))){
  let id='starter-product-'+product.key,index=2;while(ids.has(id))id='starter-product-'+product.key+'-'+index++;
  ids.add(id);productMap.set(product.key,id);
  data.products.push({id,name:product.name,unit:product.unit,nutrition:{...product.nutrition},price:{quantity:product.pack,purchaseStep:product.pack,byn:null,status:'estimate',date:'',source:''},note:'Справочные КБЖУ и типовая упаковка. Можно уточнить по своему продукту.'});
 }
 for(const recipe of templates){
  let recipeId='starter-recipe-'+recipe.key,index=2;while(data.recipes.some(r=>r.id===recipeId))recipeId='starter-recipe-'+recipe.key+'-'+index++;
  data.recipes.push({id:recipeId,sketchKey:recipe.key,title:recipe.title,meal:recipe.meal,portions:1,ingredients:recipe.ingredients.map(i=>({productId:productMap.get(i.productKey),quantity:i.quantity})),instructions:recipe.instructions,minutes:recipe.minutes??null,notes:'Шаблон блюда. КБЖУ рассчитаны по справочным значениям продуктов.',draft:true});
 }
 data.starterLibraryVersion=1;return true;
}
