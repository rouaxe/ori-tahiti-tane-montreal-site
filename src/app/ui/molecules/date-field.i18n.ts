import type { Lang } from '@shared/registration';

export const CALENDAR: Record<Lang, object> = {
  fr: {
    dayNames: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    dayNamesShort: ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
    dayNamesMin: ['di', 'lu', 'ma', 'me', 'je', 've', 'sa'],
    monthNames: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
    monthNamesShort: ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'],
    chooseYear: 'Choisir l’année', chooseMonth: 'Choisir le mois', chooseDate: 'Choisir la date',
    prevDecade: 'Décennie précédente', nextDecade: 'Décennie suivante', prevYear: 'Année précédente', nextYear: 'Année suivante',
    prevMonth: 'Mois précédent', nextMonth: 'Mois suivant', today: 'Aujourd’hui', clear: 'Effacer', firstDayOfWeek: 0,
  },
  en: {
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNamesMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthNamesShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    chooseYear: 'Choose year', chooseMonth: 'Choose month', chooseDate: 'Choose date',
    prevDecade: 'Previous decade', nextDecade: 'Next decade', prevYear: 'Previous year', nextYear: 'Next year',
    prevMonth: 'Previous month', nextMonth: 'Next month', today: 'Today', clear: 'Clear', firstDayOfWeek: 0,
  },
};
