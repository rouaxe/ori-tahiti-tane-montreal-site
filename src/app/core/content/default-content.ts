import { ADDRESS, DEFAULT_PLANS, HEALTH_CONSENT, TEAM_EMAIL, TERMS } from '@shared/defaults';
import { QUESTIONS } from '@shared/registration';
import type { Credit, GalleryPhoto, Localized, SiteContent } from './content.model';

const t = (fr: string, en: string): Localized => ({ fr, en });
const KOREA: Credit = { name: 'République de Corée, KOREA.NET', url: 'https://commons.wikimedia.org/wiki/File:35th_Korea_Dance_Festival%27s_Overseas_Dance_Troupe_Showcase_%2855559957048%29.jpg' };
const BEUGNOT: Credit = { name: 'Eric Beugnot', url: 'https://commons.wikimedia.org/wiki/Special:ListFiles/Eric_Beugnot' };

const photo = (name: string, credit: Credit, alt: Localized, caption: Localized, x = 50, y = 26): GalleryPhoto => ({ src: `images/${name}.webp`, credit, alt, caption, x, y });
const trio = photo('trio', KOREA, t('Trois danseurs tahitiens en haute coiffe tressée et plastron à motifs, main levée', 'Three Tahitian dancers in tall woven headdresses and patterned breastplates, one hand raised'), t('Trois danseurs avancent du même pas, main levée', 'Three dancers step forward together, one hand raised'));
const hommes = photo('hommes', BEUGNOT, t('Danseurs en pareo bleu et colliers de fibres, bras tendus, sur fond noir', 'Dancers in blue pareo and fibre necklaces, arms outstretched, on a black background'), t('Trois danseurs, bras tendus dans le même geste', 'Three dancers, arms reaching in one gesture'));
const guerrier = photo('guerrier', KOREA, t('Danseur tahitien en haute coiffe tressée, un poing sur la hanche et l’autre main levée', 'Tahitian dancer in a tall woven headdress, one fist on his hip and the other hand raised'), t('Haute coiffe tressée, appuis larges, regard vers la salle', 'Tall woven headdress, wide stance, eyes on the audience'));
const cri = photo('cri', KOREA, t('Danseur tahitien en costume, bouche ouverte dans un cri, main levée', 'Tahitian dancer in costume, calling out with one hand raised'), t('Le cri du danseur', 'The dancer’s call'));
const garde = photo('garde', KOREA, t('Danseurs tahitiens en haute coiffe tressée, genoux fléchis, bras tendu', 'Tahitian dancers in tall woven headdresses, knees bent, one arm outstretched'), t('Le pas des hommes, genoux ouverts', 'The men’s step, knees open'));
const danseur = photo('danseur', BEUGNOT, t('Danseur ancré sur ses appuis, genoux fléchis, bras tendus', 'Dancer in a grounded stance, knees bent, arms outstretched'), t('Un danseur, genoux fléchis et regard fixe', 'A dancer, knees bent, eyes locked'));
const pas = photo('pas', KOREA, t('Danseur tahitien aux jambes tatouées, en appui sur une jambe', 'Tahitian dancer with tattooed legs, balancing on one leg'), t('Tatouages et costume, en plein mouvement', 'Tattoos and costume, in full motion'));

/** Parties de la fenêtre « Conditions du site ». */
export const SITE_TERMS = ['cgu.1', 'cgu.2', 'cgu.3', 'cgu.4'];

/** Contenu d'origine. Le mode édition l'enrichit sans toucher à ce fichier. */
export const DEFAULT_CONTENT: SiteContent = {
  texts: {
    'nav.esprit': t('L’esprit', 'Our spirit'),
    'nav.galerie': t('Galerie', 'Gallery'),
    'nav.forfaits': t('Forfaits', 'Plans'),
    'nav.conditions': t('Conditions', 'Terms'),
    'nav.inscription': t('S’inscrire', 'Sign up'),
    'hero.title': t('‘Ori Tahiti Tāne', '‘Ori Tahiti Tāne'),
    'hero.city': t('Montréal', 'Montréal'),
    'hero.lead': t('Le collectif masculin de danse traditionnelle tahitienne.', 'The men’s collective of traditional Tahitian dance.'),
    'hero.cta': t('Danser avec nous', 'Dance with us'),
    'hero.plans': t('Voir les forfaits', 'See the plans'),
    'esprit.title': t('L’esprit du guerrier', 'The spirit of the warrior'),
    'esprit.intro': t('Notre groupe réunit des hommes animés par la culture polynésienne, le dépassement physique et le respect des traditions du fenua.', 'Our group brings together men driven by Polynesian culture, physical challenge and respect for the traditions of the fenua.'),
    'esprit.1.title': t('Puissance et pā‘oti', 'Power and pā‘oti'),
    'esprit.1.text': t('Postures ancrées au sol, battements de genoux, frappes thoraciques et cris guerriers porteurs de mana.', 'Grounded stances, scissoring knees, chest strikes and warrior calls that carry mana.'),
    'esprit.2.title': t('Maniement de la lance', 'Spear handling'),
    'esprit.2.text': t('Maîtrise chorégraphique et martiale de la lance en bambou et fibres naturelles, symbole de protection et de discipline.', 'Choreographic and martial mastery of the bamboo and natural-fibre spear, a symbol of protection and discipline.'),
    'esprit.3.title': t('Rythme et percussions', 'Rhythm and drums'),
    'esprit.3.text': t('En phase avec les tō‘ere et les pahu, nous racontons les légendes et les récits héroïques de Polynésie.', 'In step with the tō‘ere and pahu, we tell the legends and heroic stories of Polynesia.'),
    'esprit.4.title': t('Un rendez-vous par semaine', 'One meeting a week'),
    'esprit.4.text': t('Fraternité, conditionnement physique et partage culturel, ouverts à tous les hommes motivés.', 'Brotherhood, conditioning and cultural sharing, open to every motivated man.'),
    'raatira.title': t('Avec l’accord de notre ra‘atira, Val Nuimahani', 'With the blessing of our ra‘atira, Val Nuimahani'),
    'raatira.1': t('Dans la tradition polynésienne, la danse guerrière ne s’improvise pas : elle se reçoit, se respecte et se transmet avec autorisation.', 'In Polynesian tradition, warrior dance is never improvised: it is received, respected and passed on with permission.'),
    'raatira.2': t('Chaque pas, chaque chant et chaque tenue porte la marque de cet engagement envers l’authenticité culturelle.', 'Every step, chant and costume carries this commitment to cultural authenticity.'),
    'raatira.thanks': t('Māuruuru roa', 'Māuruuru roa'),
    'galerie.title': t('Galerie', 'Gallery'),
    'galerie.intro': t('Les hommes en scène, du premier pas au cri.', 'Men on stage, from the first step to the call.'),
    'nouvelles.title': t('Nouvelles', 'News'),
    'forfaits.title': t('Forfaits', 'Plans'),
    'forfaits.intro': t('Un entraînement par semaine. Prix en dollars canadiens, toutes taxes comprises (TTC).', 'One practice a week. Prices in Canadian dollars, all taxes included.'),
    'forfaits.cta': t('Choisir', 'Choose'),
    'etapes.title': t('Entrer dans le cercle', 'Step into the circle'),
    'etapes.1.title': t('Choisissez votre forfait', 'Choose your plan'),
    'etapes.1.text': t('Séance découverte, mensuel ou trimestriel.', 'Trial class, monthly or three-month.'),
    'etapes.2.title': t('Remplissez le questionnaire de santé', 'Fill in the health questionnaire'),
    'etapes.2.text': t('Obligatoire pour toute nouvelle personne, avant le premier cours.', 'Required for every newcomer, before the first class.'),
    'etapes.3.title': t('Recevez la confirmation par courriel', 'Get your confirmation by email'),
    'etapes.3.text': t('Avec l’adresse, puis le jour et l’heure de la pratique.', 'With the address, then the day and time of practice.'),
    'conditions.title': t('Conditions', 'Terms'),
    'conditions.text': t('Les abonnements ne sont pas remboursables. Le questionnaire de santé est obligatoire pour participer.', 'Subscriptions are non-refundable. The health questionnaire is required to take part.'),
    'conditions.cta': t('Commencer mon inscription', 'Start my registration'),
    'conditions.more': t('Lire les conditions', 'Read the terms'),
    'cgu.1.title': t('Abonnements', 'Subscriptions'),
    'cgu.1.text': t('Les abonnements ne sont pas remboursables. Les prix sont en dollars canadiens, toutes taxes comprises.', 'Subscriptions are non-refundable. Prices are in Canadian dollars, all taxes included.'),
    'cgu.2.title': t('Questionnaire de santé', 'Health questionnaire'),
    'cgu.2.text': t('Il est obligatoire pour toute nouvelle personne, avant le premier cours. Si votre état de santé change, prévenez l’instructeur.', 'It is required for every newcomer, before the first class. If your health changes, tell the instructor.'),
    'cgu.3.title': t('Vie privée', 'Privacy'),
    'cgu.3.text': t(`Vos coordonnées et vos réponses de santé servent seulement à votre inscription et à votre sécurité pendant les cours. Pour les consulter, les corriger ou les faire supprimer, écrivez à ${TEAM_EMAIL}. La carte du site vient de Google, qui reçoit votre adresse IP quand elle s’affiche.`, `Your contact details and health answers are used only for your registration and your safety during classes. To see, correct or delete them, write to ${TEAM_EMAIL}. The map on this site comes from Google, which receives your IP address when it is displayed.`),
    'cgu.4.title': t('Compte et paiements', 'Account and payments'),
    'cgu.4.text': t(`Le compte est facultatif. L’équipe voit le courriel des comptes créés, les forfaits, les paiements, les présences et le questionnaire de santé. Elle ne voit jamais votre mot de passe et ne peut pas le choisir à votre place : elle peut seulement vous envoyer un code pour en créer un nouveau. Vous changez vous-même votre courriel dans votre compte. Un forfait est à payer à chaque nouvelle période, sans prélèvement automatique. Vous recevez un rappel par courriel quand il est à payer ou qu’il n’a plus de séance. Si vous choisissez « Continuer avec Google », Google nous transmet votre nom et votre courriel. Pour supprimer votre compte, écrivez à ${TEAM_EMAIL}.`, `An account is optional. The team sees the email of created accounts, plans, payments, attendance and the health questionnaire. It never sees your password and cannot choose it for you: it can only send you a code to create a new one. You change your email yourself in your account. A plan is due for each new period, with no automatic charge. You receive an email reminder when it is due or has no classes left. If you choose “Continue with Google”, Google shares your name and email with us. To delete your account, write to ${TEAM_EMAIL}.`),
    'pied.adresse': ADDRESS,
    'inscription.title': t('Inscription et questionnaire de santé', 'Registration and health questionnaire'),
    'inscription.intro': t('Obligatoire pour toute nouvelle personne, avant le premier cours. Vos réponses sont réservées à l’instructeur.', 'Required for every newcomer, before the first class. Your answers are for the instructor only.'),
    'inscription.accurate': t('Je confirme que les informations fournies sont exactes. Je m’engage à informer l’instructeur de tout changement de mon état de santé et à arrêter l’activité si je ressens une douleur inhabituelle, un malaise ou un essoufflement anormal.', 'I confirm that the information provided is accurate. I agree to tell the instructor about any change in my health and to stop the activity if I feel unusual pain, faintness or abnormal shortness of breath.'),
    'inscription.terms': TERMS,
    'inscription.consent': HEALTH_CONSENT,
    ...Object.fromEntries(QUESTIONS.map(q => [`inscription.${q.id}`, t(q.fr, q.en)])),
  },
  photos: {
    'hero.1': { ...cri, y: 30 },
    'hero.2': { ...trio, y: 30 },
    'hero.3': { ...garde, y: 30 },
    raatira: { ...hommes, x: 60, y: 20 },
  },
  gallery: [trio, hommes, guerrier, cri, garde, danseur, pas],
  plans: DEFAULT_PLANS,
  news: [],
  hidden: [],
};
