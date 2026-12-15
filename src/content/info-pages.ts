// The texts of the information pages (about, contact, FAQ, returns, privacy, terms, medical disclaimer).
// They live here, not in the dictionaries, because they are long and only the server needs them:
// the dictionaries are also sent to the browser, and these pages would make every page heavier.
//
// IMPORTANT: this is a learning project. These texts describe what THIS code really does with data,
// but they were not written by a lawyer. A real business must have them checked before selling.
import "server-only";
import type { Locale } from "@/i18n";

export const INFO_PAGES = ["about", "contact", "faq", "returns", "privacy", "terms", "medical"] as const;
export type InfoSlug = (typeof INFO_PAGES)[number];

/** A paragraph is a string; a bullet list is an array of strings. */
export type Block = string | string[];
export type Section = { heading: string; blocks: Block[] };
export type InfoText = { title: string; description: string; sections: Section[] };

/** The date the texts were last changed. Change it whenever you change a text. */
export const UPDATED = "2026-12-15";

export const infoPages: Record<InfoSlug, Record<Locale, InfoText>> = {
  about: {
    en: {
      title: "About HomeCare",
      description: "Who we are and how HomeCare works.",
      sections: [
        {
          heading: "A demo store",
          blocks: [
            "HomeCare is a demo store, built from scratch as a learning project. It shows how a complete, secure online shop works in Egypt, in Arabic and English. It is not a real company, and orders placed here are not delivered.",
          ],
        },
        {
          heading: "What we sell",
          blocks: [
            "Small devices that make care at home easier: massagers, devices for mother and baby, personal care and medication helpers. No prescription medicines, nothing large, so a normal courier can deliver everything.",
          ],
        },
        {
          heading: "How it works",
          blocks: [
            [
              "Delivery to all 27 governorates, with the fee shown before you order.",
              "Pay cash on delivery, or by card or mobile wallet through Paymob.",
              "Questions? Ask us on WhatsApp, before or after you order.",
            ],
          ],
        },
      ],
    },
    ar: {
      title: "عن هوم كير",
      description: "من نحن وكيف يعمل متجر هوم كير.",
      sections: [
        {
          heading: "متجر تجريبي",
          blocks: [
            "هوم كير متجر تجريبي تم بناؤه من الصفر كمشروع تعليمي. يوضّح كيف يعمل متجر إلكتروني كامل وآمن في مصر، بالعربية والإنجليزية. هو ليس شركة حقيقية، والطلبات التي تتم هنا لا يتم توصيلها.",
          ],
        },
        {
          heading: "ماذا نبيع",
          blocks: [
            "أجهزة صغيرة تجعل الرعاية في البيت أسهل: أجهزة مساج، أجهزة للأم والطفل، وأدوات للعناية الشخصية وتنظيم الأدوية. لا نبيع أدوية تحتاج إلى روشتة، ولا منتجات كبيرة الحجم، لذلك يمكن لأي شركة شحن عادية توصيلها.",
          ],
        },
        {
          heading: "كيف نعمل",
          blocks: [
            [
              "توصيل لكل المحافظات الـ27، وتظهر لك تكلفة التوصيل قبل أن تطلب.",
              "ادفع عند الاستلام، أو بالبطاقة أو المحفظة الإلكترونية عن طريق Paymob.",
              "عندك سؤال؟ اسألنا على واتساب، قبل الطلب أو بعده.",
            ],
          ],
        },
      ],
    },
  },

  contact: {
    en: {
      title: "Contact us",
      description: "How to reach HomeCare.",
      sections: [
        {
          heading: "WhatsApp",
          blocks: ["The fastest way to reach us is WhatsApp. Tell us your order number (for example HC-2026-000123) if your question is about an order."],
        },
        {
          heading: "When we answer",
          blocks: ["Saturday to Thursday, 10 AM to 8 PM (Cairo time). Messages sent at other times are answered the next working day."],
        },
      ],
    },
    ar: {
      title: "تواصل معنا",
      description: "كيف تتواصل مع هوم كير.",
      sections: [
        {
          heading: "واتساب",
          blocks: ["أسرع طريقة للتواصل معنا هي واتساب. لو سؤالك عن طلب، اكتب لنا رقم الطلب (مثلًا HC-2026-000123)."],
        },
        {
          heading: "مواعيد الرد",
          blocks: ["من السبت إلى الخميس، من 10 صباحًا حتى 8 مساءً (بتوقيت القاهرة). الرسائل التي تصل في وقت آخر نرد عليها في يوم العمل التالي."],
        },
      ],
    },
  },

  faq: {
    en: {
      title: "Frequently asked questions",
      description: "Answers about ordering, payment, delivery and returns.",
      sections: [
        { heading: "Do I need an account to order?", blocks: ["No. You only fill in your name, mobile number and address at checkout."] },
        { heading: "How can I pay?", blocks: ["Cash on delivery everywhere in Egypt, or online by Visa, Mastercard, Meeza or a mobile wallet. Online payments go through Paymob: we never see your card number."] },
        { heading: "How much is delivery, and how long does it take?", blocks: ["It depends on your governorate. The page “Delivery areas & fees” shows the fee and the number of working days for every governorate."] },
        { heading: "Will someone call me?", blocks: ["Yes. For cash on delivery we call to confirm the order before we ship it."] },
        { heading: "Can I return a product?", blocks: ["Yes, within 14 days if it is unused and in its original packaging. Some hygiene products can only be returned if they are faulty. See “Returns & refunds”."] },
        { heading: "Is the packaging discreet?", blocks: ["Yes. The outside of the package doesn't say what is inside. You can also write a note at checkout."] },
        { heading: "Can I order for someone else?", blocks: ["Yes. At checkout, add the name and mobile number of the person who will receive it."] },
      ],
    },
    ar: {
      title: "الأسئلة الشائعة",
      description: "إجابات عن الطلب والدفع والتوصيل والإرجاع.",
      sections: [
        { heading: "هل أحتاج إلى حساب لأطلب؟", blocks: ["لا. تكتب فقط اسمك ورقم موبايلك وعنوانك عند إتمام الطلب."] },
        { heading: "كيف أدفع؟", blocks: ["الدفع عند الاستلام متاح في كل مصر، أو الدفع أونلاين بفيزا أو ماستركارد أو ميزة أو المحفظة الإلكترونية. الدفع أونلاين يتم عن طريق Paymob، ولا نرى رقم بطاقتك أبدًا."] },
        { heading: "كم تكلفة التوصيل وكم يستغرق؟", blocks: ["حسب محافظتك. صفحة «مناطق التوصيل والأسعار» توضّح التكلفة وعدد أيام العمل لكل محافظة."] },
        { heading: "هل سيتصل بي أحد؟", blocks: ["نعم. في الدفع عند الاستلام نتصل بك لتأكيد الطلب قبل شحنه."] },
        { heading: "هل يمكنني إرجاع منتج؟", blocks: ["نعم، خلال 14 يومًا إذا لم يُستخدم وكان في عبوته الأصلية. بعض منتجات العناية الشخصية لا تُرجَع إلا إذا كان بها عيب. اقرأ «الإرجاع واسترداد المبلغ»."] },
        { heading: "هل التغليف لا يُظهر المحتوى؟", blocks: ["نعم. لا يظهر على الطرد من الخارج ما بداخله. ويمكنك أيضًا كتابة ملاحظة عند إتمام الطلب."] },
        { heading: "هل يمكنني الطلب لشخص آخر؟", blocks: ["نعم. عند إتمام الطلب أضف اسم ورقم موبايل الشخص الذي سيستلم الطلب."] },
      ],
    },
  },

  returns: {
    en: {
      title: "Returns & refunds",
      description: "How to return a product and get your money back.",
      sections: [
        {
          heading: "14 days to change your mind",
          blocks: ["You can return a product within 14 days of receiving it, if it is unused, complete and in its original packaging. Tell us on WhatsApp with your order number, and we arrange the pickup."],
        },
        {
          heading: "Hygiene products",
          blocks: [
            "For health reasons, these can only be returned unopened, or if they are faulty:",
            ["Breast pump", "Nasal aspirator", "Water flosser", "Nail file and any product that touches the body directly once opened"],
          ],
        },
        {
          heading: "Faulty or wrong product",
          blocks: ["If a product is faulty, damaged in delivery, or not what you ordered, tell us within 30 days. We replace it or refund it, and you don't pay for the return delivery."],
        },
        {
          heading: "Your refund",
          blocks: [
            [
              "Card or wallet payments: refunded to the same card or wallet. The bank may take some days to show it.",
              "Cash on delivery: refunded by mobile wallet or bank transfer, as you prefer.",
              "Delivery fees are refunded when the product was faulty or wrong.",
            ],
          ],
        },
      ],
    },
    ar: {
      title: "الإرجاع واسترداد المبلغ",
      description: "كيف ترجع منتجًا وتسترد فلوسك.",
      sections: [
        {
          heading: "14 يومًا لتغيير رأيك",
          blocks: ["يمكنك إرجاع المنتج خلال 14 يومًا من استلامه، إذا لم يُستخدم وكان كاملًا وفي عبوته الأصلية. أبلغنا على واتساب برقم الطلب، ونرتّب نحن استلامه منك."],
        },
        {
          heading: "منتجات العناية الشخصية",
          blocks: [
            "لأسباب صحية، لا تُرجَع هذه المنتجات إلا إذا لم تُفتح، أو إذا كان بها عيب:",
            ["شفاط الثدي", "شفاط الأنف", "جهاز تنظيف الأسنان بالماء", "مبرد الأظافر وأي منتج يلمس الجسم مباشرةً بعد فتحه"],
          ],
        },
        {
          heading: "منتج به عيب أو منتج خطأ",
          blocks: ["إذا كان المنتج به عيب، أو تلف أثناء التوصيل، أو ليس ما طلبته، أبلغنا خلال 30 يومًا. نستبدله أو نرد لك ثمنه، ولا تدفع أنت تكلفة توصيل الإرجاع."],
        },
        {
          heading: "استرداد المبلغ",
          blocks: [
            [
              "الدفع بالبطاقة أو المحفظة: يُرد المبلغ لنفس البطاقة أو المحفظة. قد يحتاج البنك بضعة أيام ليظهر.",
              "الدفع عند الاستلام: يُرد المبلغ على محفظة إلكترونية أو بتحويل بنكي، كما تفضّل.",
              "تُرد تكلفة التوصيل إذا كان المنتج به عيب أو كان خطأ.",
            ],
          ],
        },
      ],
    },
  },

  privacy: {
    en: {
      title: "Privacy policy",
      description: "Which personal data HomeCare collects, why, and your rights.",
      sections: [
        {
          heading: "In short",
          blocks: ["We only collect what we need to deliver your order. We don't sell your data, we don't show you adverts, and we don't use tracking cookies. This policy follows Egypt's Personal Data Protection Law (No. 151 of 2020)."],
        },
        {
          heading: "What we collect when you order",
          blocks: [
            [
              "Your name and mobile number, to confirm the order and for the courier.",
              "Your governorate, area and address, to deliver it.",
              "Your email address, only if you give it, to send you order updates.",
              "The receiver's name and mobile number, if someone else receives the order.",
              "Your notes, the products you ordered and what you paid.",
            ],
            "We never ask for health information, and you should not write any in the notes.",
          ],
        },
        {
          heading: "Payments",
          blocks: ["Card and wallet payments are handled by Paymob. Your card number goes directly to Paymob and never reaches us. We only receive whether the payment succeeded."],
        },
        {
          heading: "Who else handles your data",
          blocks: [
            "We use a few service providers, only for the purpose shown:",
            [
              "Vercel (website hosting) and Neon (database): our servers are in Frankfurt, Germany.",
              "Paymob: online payments.",
              "Resend: sending order emails, if you gave your email.",
              "Telegram: a new-order alert to the shop owner, with your name, governorate and the products.",
              "Sentry: error reports, so we can fix problems. We remove names, phone numbers, emails, addresses and order links before a report leaves our server.",
              "GitHub: a nightly backup of the database, locked so that only the shop owner can open it.",
            ],
          ],
        },
        {
          heading: "Cookies and visitor counts",
          blocks: [
            "Your cart is saved in your own browser, not on our servers. We count visits with Vercel Web Analytics, which uses no cookies and doesn't build a profile of you. We remove searches and order links from the pages it counts. The only cookies are for staff who sign in to manage the shop.",
          ],
        },
        {
          heading: "Protection against abuse",
          blocks: ["To stop robots and fake orders, we count orders per mobile number and per internet address. We store them only scrambled, so they reveal nobody, and the count starts again every hour."],
        },
        {
          heading: "How long we keep it",
          blocks: ["We keep orders as long as Egyptian tax and accounting rules require. Backups are deleted after 90 days."],
        },
        {
          heading: "Your rights",
          blocks: [
            "Under Law 151 of 2020 you can ask us to:",
            ["Tell you which data we have about you, and give you a copy", "Correct it", "Delete it, when we no longer need to keep it by law", "Stop using it for a purpose you object to"],
            "Ask us on WhatsApp. We answer within 30 days.",
          ],
        },
        {
          heading: "Changes",
          blocks: ["If we change this policy, we change the date at the bottom of this page."],
        },
      ],
    },
    ar: {
      title: "سياسة الخصوصية",
      description: "ما البيانات الشخصية التي يجمعها هوم كير، ولماذا، وما حقوقك.",
      sections: [
        {
          heading: "باختصار",
          blocks: ["نجمع فقط ما نحتاجه لتوصيل طلبك. لا نبيع بياناتك، ولا نعرض عليك إعلانات، ولا نستخدم ملفات تعريف ارتباط (كوكيز) للتتبّع. تتبع هذه السياسة قانون حماية البيانات الشخصية المصري (رقم 151 لسنة 2020)."],
        },
        {
          heading: "ما نجمعه عند الطلب",
          blocks: [
            [
              "اسمك ورقم موبايلك، لتأكيد الطلب ولشركة الشحن.",
              "محافظتك ومنطقتك وعنوانك، لتوصيل الطلب.",
              "بريدك الإلكتروني، فقط إذا كتبته، لنرسل لك تحديثات الطلب.",
              "اسم ورقم موبايل المستلم، إذا كان شخص آخر سيستلم الطلب.",
              "ملاحظاتك، والمنتجات التي طلبتها، والمبلغ الذي دفعته.",
            ],
            "لا نطلب أبدًا معلومات صحية، ونرجو ألا تكتبها في الملاحظات.",
          ],
        },
        {
          heading: "الدفع",
          blocks: ["الدفع بالبطاقة والمحفظة تتولاه شركة Paymob. رقم بطاقتك يذهب مباشرةً إلى Paymob ولا يصل إلينا أبدًا. نعرف فقط هل تم الدفع أم لا."],
        },
        {
          heading: "من يتعامل أيضًا مع بياناتك",
          blocks: [
            "نستخدم عددًا قليلًا من مقدّمي الخدمات، وفقط للغرض المذكور:",
            [
              "Vercel (استضافة الموقع) و Neon (قاعدة البيانات): خوادمنا في فرانكفورت بألمانيا.",
              "Paymob: الدفع أونلاين.",
              "Resend: إرسال رسائل الطلب بالبريد، إذا كتبت بريدك.",
              "Telegram: تنبيه بالطلب الجديد لصاحب المتجر، فيه اسمك ومحافظتك والمنتجات.",
              "Sentry: تقارير الأخطاء، لنصلح المشاكل. نحذف الأسماء وأرقام الموبايل والبريد والعناوين وروابط الطلبات قبل أن يخرج التقرير من خادمنا.",
              "GitHub: نسخة احتياطية ليلية من قاعدة البيانات، مقفلة بحيث لا يفتحها إلا صاحب المتجر.",
            ],
          ],
        },
        {
          heading: "الكوكيز وعدد الزوار",
          blocks: [
            "سلة التسوق محفوظة في متصفحك أنت، وليس على خوادمنا. نعدّ الزيارات باستخدام Vercel Web Analytics، وهي لا تستخدم كوكيز ولا تكوّن ملفًا عنك. نحذف كلمات البحث وروابط الطلبات من الصفحات التي تُعدّ. الكوكيز الوحيدة هي لفريق العمل الذي يسجّل الدخول لإدارة المتجر.",
          ],
        },
        {
          heading: "الحماية من إساءة الاستخدام",
          blocks: ["لإيقاف البرامج الآلية والطلبات المزيفة، نعدّ الطلبات لكل رقم موبايل ولكل عنوان إنترنت. نحفظ هذه البيانات مشفّرة فقط فلا تكشف أحدًا، ويبدأ العدّ من جديد كل ساعة."],
        },
        {
          heading: "مدة الاحتفاظ",
          blocks: ["نحتفظ بالطلبات طوال المدة التي تفرضها قواعد الضرائب والمحاسبة في مصر. النسخ الاحتياطية تُحذف بعد 90 يومًا."],
        },
        {
          heading: "حقوقك",
          blocks: [
            "طبقًا للقانون 151 لسنة 2020 يحق لك أن تطلب منا:",
            ["أن نخبرك بالبيانات التي لدينا عنك، ونعطيك نسخة منها", "تصحيحها", "حذفها، عندما لا يلزمنا القانون بالاحتفاظ بها", "التوقف عن استخدامها لغرض تعترض عليه"],
            "اطلب ذلك منا على واتساب. نرد خلال 30 يومًا.",
          ],
        },
        {
          heading: "التغييرات",
          blocks: ["إذا غيّرنا هذه السياسة، نغيّر التاريخ في أسفل هذه الصفحة."],
        },
      ],
    },
  },

  terms: {
    en: {
      title: "Terms of sale",
      description: "The rules for buying from HomeCare.",
      sections: [
        {
          heading: "Demo store",
          blocks: ["HomeCare is a learning project. Orders placed here are tests: they are not delivered, and online payments run in Paymob's test mode, so no real money is taken."],
        },
        {
          heading: "Prices",
          blocks: ["Prices are in Egyptian pounds and include 14% VAT. The delivery fee depends on your governorate and is shown before you confirm. The price you see when you place the order is the price you pay."],
        },
        {
          heading: "Your order",
          blocks: [
            "Your order is confirmed when you see the order number. We may cancel an order, and refund anything you paid, if:",
            ["The product is no longer in stock", "We can't reach you to confirm a cash-on-delivery order", "The order looks fake or abusive"],
            "You can order at most 5 pieces of each product per order.",
          ],
        },
        {
          heading: "Delivery",
          blocks: ["Delivery times are estimates in working days. Please check the package when it arrives and tell us at once if it is damaged."],
        },
        {
          heading: "Returns",
          blocks: ["See “Returns & refunds”. These terms don't take away any right you have under Egypt's Consumer Protection Law (No. 181 of 2018)."],
        },
        {
          heading: "Using the products",
          blocks: ["Read the instructions that come with each device. See also our “Medical disclaimer”."],
        },
      ],
    },
    ar: {
      title: "شروط البيع",
      description: "قواعد الشراء من هوم كير.",
      sections: [
        {
          heading: "متجر تجريبي",
          blocks: ["هوم كير مشروع تعليمي. الطلبات التي تتم هنا تجريبية: لا يتم توصيلها، والدفع أونلاين يعمل في وضع الاختبار لدى Paymob، فلا يُخصم أي مبلغ حقيقي."],
        },
        {
          heading: "الأسعار",
          blocks: ["الأسعار بالجنيه المصري وتشمل ضريبة القيمة المضافة 14%. تكلفة التوصيل حسب محافظتك وتظهر قبل أن تؤكد الطلب. السعر الذي تراه عند الطلب هو السعر الذي تدفعه."],
        },
        {
          heading: "طلبك",
          blocks: [
            "يتأكد طلبك عندما ترى رقم الطلب. قد نلغي الطلب، ونرد أي مبلغ دفعته، في الحالات التالية:",
            ["إذا نفد المنتج من المخزون", "إذا لم نستطع الوصول إليك لتأكيد طلب الدفع عند الاستلام", "إذا بدا الطلب مزيفًا أو مسيئًا"],
            "يمكنك طلب 5 قطع كحد أقصى من كل منتج في الطلب الواحد.",
          ],
        },
        {
          heading: "التوصيل",
          blocks: ["مواعيد التوصيل تقديرية بأيام العمل. افحص الطرد عند وصوله وأبلغنا فورًا إذا كان تالفًا."],
        },
        {
          heading: "الإرجاع",
          blocks: ["اقرأ «الإرجاع واسترداد المبلغ». هذه الشروط لا تنتقص من أي حق لك في قانون حماية المستهلك المصري (رقم 181 لسنة 2018)."],
        },
        {
          heading: "استخدام المنتجات",
          blocks: ["اقرأ التعليمات المرفقة مع كل جهاز. واقرأ أيضًا «إخلاء المسؤولية الطبية»."],
        },
      ],
    },
  },

  medical: {
    en: {
      title: "Medical disclaimer",
      description: "Our products help with care at home. They don't replace a doctor.",
      sections: [
        {
          heading: "Not medical advice",
          blocks: ["The products and texts on HomeCare are for general information and comfort at home. They are not medical advice, and they don't diagnose, treat or cure any illness."],
        },
        {
          heading: "Ask a doctor first if",
          blocks: [["You are pregnant, or the product is for a baby under 6 months", "You have a heart condition, a pacemaker, diabetes or poor blood circulation", "The pain is strong, new, or doesn't go away", "You are not sure whether a device is right for you"]],
        },
        {
          heading: "In an emergency",
          blocks: ["Don't wait for a device or a message from us. Call an ambulance on 123, or go to the nearest hospital."],
        },
        {
          heading: "Use devices safely",
          blocks: ["Follow the instructions that come with each device, keep them away from children unless they are made for children, and stop using a device if it hurts or causes redness."],
        },
      ],
    },
    ar: {
      title: "إخلاء المسؤولية الطبية",
      description: "منتجاتنا تساعد في الرعاية بالبيت، لكنها لا تغني عن الطبيب.",
      sections: [
        {
          heading: "ليست نصيحة طبية",
          blocks: ["المنتجات والنصوص على هوم كير للمعلومات العامة وللراحة في البيت. هي ليست نصيحة طبية، ولا تشخّص أو تعالج أو تشفي أي مرض."],
        },
        {
          heading: "استشر الطبيب أولًا إذا",
          blocks: [["كنتِ حاملًا، أو كان المنتج لطفل عمره أقل من 6 أشهر", "كان لديك مرض في القلب، أو جهاز منظّم لضربات القلب، أو سكري، أو ضعف في الدورة الدموية", "كان الألم شديدًا أو جديدًا أو لا يزول", "لم تكن متأكدًا أن الجهاز مناسب لك"]],
        },
        {
          heading: "في حالات الطوارئ",
          blocks: ["لا تنتظر جهازًا أو رسالة منا. اتصل بالإسعاف على 123، أو اذهب لأقرب مستشفى."],
        },
        {
          heading: "استخدم الأجهزة بأمان",
          blocks: ["اتبع التعليمات المرفقة مع كل جهاز، وأبعِدها عن الأطفال إلا إذا كانت مصنوعة لهم، وتوقف عن استخدام الجهاز إذا سبّب ألمًا أو احمرارًا."],
        },
      ],
    },
  },
};
