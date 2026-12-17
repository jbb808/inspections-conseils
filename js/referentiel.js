/* Référentiel : barème, critères du bulletin et banque d'observations de l'IPR */
'use strict';
var REF = (function () {
  var NIVEAUX = ['Médiocre', 'Passable', 'Assez bon', 'Bon', 'Très bon', 'Excellent'];
  var ABREV = ['M', 'P', 'AB', 'B', 'TB', 'E'];
  var POINTS = [0, 1.5, 2, 2.25, 2.5, 3];

  var CENSEUR = [
    'Ponctualité', 'Assiduité', 'Tenue et correction', 'Relations humaines',
    "Esprit d'initiative", 'Disponibilité', "Participation à la vie de l'établissement",
    'Effectivité des évaluations et C.R.', 'Tenue des cahiers de textes', 'Rapport avec les élèves'
  ];
  var AP = ['Contribution aux productions des docs péd', 'Collaboration'];

  /* Volet IPR : rubriques et critères, dans l'ordre exact du bulletin.
     pos : aspect positif (Très bon, Excellent)
     moy : point à consolider (Assez bon)
     neg : aspect négatif (Médiocre, Passable)
     con : conseil associé                                                      */
  var IPR = [
    { rub: 'Productions des documents pédagogiques', items: [
      { lib: 'Projets péda/Progressions annuel.',
        pos: 'Projet pédagogique et progression annuelle disponibles, à jour et conformes aux programmes officiels.',
        moy: 'Projet pédagogique et progression annuelle présents mais incomplets ou peu actualisés.',
        neg: 'Projet pédagogique et progression annuelle absents ou non conformes aux programmes officiels.',
        con: 'Élaborer le projet pédagogique et la progression annuelle à partir des programmes et des progressions harmonisées.' },
      { lib: "Rapport des Conseils d'enseignement",
        pos: "Participation active aux conseils d'enseignement, rapports disponibles et bien tenus.",
        moy: "Rapports des conseils d'enseignement disponibles mais irréguliers ou peu détaillés.",
        neg: "Rapports des conseils d'enseignement absents ou non tenus.",
        con: "Participer régulièrement aux conseils d'enseignement et en conserver les rapports signés." },
      { lib: 'Fiches de suivi pédagogique',
        pos: 'Fiches de suivi pédagogique bien renseignées et exploitées.',
        moy: 'Fiches de suivi pédagogique tenues de façon irrégulière.',
        neg: 'Fiches de suivi pédagogique absentes ou non renseignées.',
        con: "Renseigner régulièrement les fiches de suivi pédagogique avec l'animateur pédagogique." },
      { lib: 'Propositions de sujets',
        pos: 'Propositions de sujets pertinentes, conformes au programme et à la démarche APC.',
        moy: 'Propositions de sujets présentes mais peu conformes aux situations de vie de l\'APC.',
        neg: 'Aucune proposition de sujets ou sujets non conformes aux exigences du programme.',
        con: "Proposer des sujets bâtis sur des situations de vie, conformes au programme et à l'APC." }
    ]},
    { rub: 'Suivi des cahiers de textes', items: [
      { lib: 'Progressions harmonisées collées',
        pos: 'Progressions harmonisées collées dans les cahiers de textes.',
        moy: 'Progressions harmonisées collées dans une partie seulement des cahiers de textes.',
        neg: 'Progressions harmonisées absentes des cahiers de textes.',
        con: 'Coller les progressions harmonisées dans chaque cahier de textes et s\'y référer.' },
      { lib: 'Qualité et régularité du remplissage',
        pos: 'Cahiers de textes remplis avec soin et régularité.',
        moy: 'Remplissage des cahiers de textes irrégulier par endroits.',
        neg: 'Cahiers de textes mal tenus ou rarement remplis.',
        con: 'Remplir le cahier de textes à la fin de chaque séance, de façon lisible et complète.' },
      { lib: 'Conformité du contenu avec les prog.',
        pos: 'Contenus du cahier de textes conformes aux programmes officiels.',
        moy: 'Quelques écarts entre les contenus du cahier de textes et les programmes.',
        neg: 'Contenus du cahier de textes non conformes aux programmes officiels.',
        con: 'Aligner les contenus enseignés sur les programmes officiels en vigueur.' },
      { lib: 'Progression dans les programmes',
        pos: 'Progression dans le programme conforme au calendrier prévu.',
        moy: 'Léger retard dans la progression du programme.',
        neg: 'Retard important dans la progression du programme.',
        con: 'Établir un plan de rattrapage pour respecter la progression harmonisée.' },
      { lib: 'Devoirs et compte-rendus',
        pos: 'Devoirs et comptes rendus régulièrement consignés dans le cahier de textes.',
        moy: 'Devoirs et comptes rendus consignés de façon irrégulière.',
        neg: 'Devoirs et comptes rendus non consignés dans le cahier de textes.',
        con: 'Consigner chaque devoir et son compte rendu dans le cahier de textes.' }
    ]},
    { rub: 'Suivi des cahiers des élèves', items: [
      { lib: 'Entretien des cahiers par les élèves',
        pos: 'Cahiers des élèves bien tenus et régulièrement contrôlés.',
        moy: 'Tenue des cahiers des élèves inégale selon les élèves.',
        neg: 'Cahiers des élèves mal tenus et peu contrôlés.',
        con: 'Contrôler et viser régulièrement les cahiers des élèves.' },
      { lib: 'Conformité : contenu et cahier de textes',
        pos: 'Contenus des cahiers des élèves conformes au cahier de textes.',
        moy: 'Quelques écarts entre les cahiers des élèves et le cahier de textes.',
        neg: 'Écarts importants entre les cahiers des élèves et le cahier de textes.',
        con: 'Veiller à la concordance entre le cahier de textes et les cahiers des élèves.' }
    ]},
    { rub: 'Devoirs et compte-rendus', items: [
      { lib: 'Conformité avec le programme',
        pos: 'Devoirs conformes au programme et aux compétences visées.',
        moy: 'Devoirs partiellement conformes au programme.',
        neg: 'Devoirs non conformes au programme.',
        con: 'Construire les devoirs à partir des compétences du programme.' },
      { lib: 'Taux de couv. des compétences(période)',
        pos: 'Bon taux de couverture des compétences sur la période.',
        moy: 'Couverture des compétences encore partielle sur la période.',
        neg: 'Faible couverture des compétences sur la période.',
        con: "Planifier les évaluations pour couvrir toutes les compétences de la période." },
      { lib: 'Qualité des questions posées',
        pos: 'Questions des devoirs claires, variées et bien graduées.',
        moy: 'Questions des devoirs peu variées ou peu graduées.',
        neg: 'Questions des devoirs imprécises et mal graduées.',
        con: 'Formuler des questions claires, graduées et liées à une situation de vie.' },
      { lib: 'Pourcentage de réussite des élèves',
        pos: 'Taux de réussite des élèves satisfaisant.',
        moy: 'Taux de réussite des élèves moyen.',
        neg: 'Taux de réussite des élèves faible.',
        con: 'Organiser la remédiation après chaque évaluation pour améliorer les résultats.' }
    ]},
    { rub: "Observations d'une leçon", items: [
      { lib: 'Ponctualité',
        pos: 'Enseignant ponctuel, leçon commencée à l\'heure.',
        moy: 'Début de leçon légèrement tardif.',
        neg: 'Retard constaté au début de la leçon.',
        con: "Respecter scrupuleusement l'horaire des cours." },
      { lib: 'Tenue et correction',
        pos: 'Tenue correcte et attitude exemplaire devant les élèves.',
        moy: 'Tenue et attitude à améliorer devant les élèves.',
        neg: 'Tenue ou attitude peu convenable devant les élèves.',
        con: 'Adopter une tenue et une attitude exemplaires devant les élèves.' },
      { lib: 'Degré prép. des supports pédagogiq.',
        pos: 'Supports pédagogiques bien préparés et adaptés à la leçon.',
        moy: 'Supports pédagogiques préparés mais insuffisamment exploités.',
        neg: 'Supports pédagogiques absents ou mal préparés.',
        con: 'Préparer à l\'avance les supports et le matériel informatique nécessaires à la leçon.' },
      { lib: 'Fiche pédagogique et déf des objectifs',
        pos: 'Fiche de préparation complète, objectifs clairement formulés.',
        moy: 'Fiche de préparation présente mais objectifs peu opérationnels.',
        neg: 'Fiche de préparation absente ou objectifs non définis.',
        con: 'Rédiger une fiche de préparation avec des objectifs opérationnels et mesurables.' },
      { lib: 'Evaluation des prérequis',
        pos: 'Prérequis vérifiés de façon pertinente en début de leçon.',
        moy: 'Vérification des prérequis sommaire.',
        neg: 'Prérequis non vérifiés en début de leçon.',
        con: 'Vérifier les prérequis par des questions ciblées avant la situation problème.' },
      { lib: 'Enthousiasme, confiance en soi, élocution',
        pos: 'Bonne élocution, enseignant enthousiaste et sûr de lui.',
        moy: 'Élocution correcte mais manque d\'assurance par moments.',
        neg: "Élocution difficile et manque d'assurance devant la classe.",
        con: 'Travailler la voix, le débit et la posture pour gagner en assurance.' },
      { lib: 'Progression vers les objectifs',
        pos: 'Démarche logique, objectifs de la leçon atteints.',
        moy: 'Objectifs de la leçon partiellement atteints.',
        neg: 'Démarche peu structurée, objectifs de la leçon non atteints.',
        con: 'Structurer la leçon en étapes claires menant aux objectifs fixés.' },
      { lib: 'Maîtrise de la salle',
        pos: 'Bonne maîtrise de la classe, discipline assurée.',
        moy: 'Maîtrise de la classe à renforcer par moments.',
        neg: 'Difficultés à maintenir la discipline dans la classe.',
        con: 'Instaurer des règles de vie claires et circuler dans la salle.' },
      { lib: 'Participation des élèves',
        pos: 'Élèves actifs et impliqués tout au long de la leçon.',
        moy: 'Participation limitée à un petit groupe d\'élèves.',
        neg: 'Faible participation des élèves, cours magistral.',
        con: 'Impliquer tous les élèves par des activités et des questions variées.' },
      { lib: 'Exploitation des auxiliaires pédagogiques',
        pos: 'Bonne exploitation des auxiliaires pédagogiques et du matériel informatique.',
        moy: 'Exploitation partielle des auxiliaires pédagogiques.',
        neg: 'Auxiliaires pédagogiques non exploités.',
        con: 'Exploiter le matériel informatique et les auxiliaires disponibles pendant la leçon.' },
      { lib: 'Evaluation de la maîtrise des compétences',
        pos: 'Évaluation formative pertinente des compétences visées.',
        moy: 'Évaluation des compétences peu fréquente pendant la leçon.',
        neg: 'Absence d\'évaluation de la maîtrise des compétences.',
        con: 'Prévoir des évaluations formatives à chaque étape de la leçon.' },
      { lib: "Utilisation de l'APC",
        pos: "Bonne application de l'APC à partir d'une situation de vie.",
        moy: "Démarche APC amorcée mais incomplète.",
        neg: "Démarche APC non appliquée, absence de situation de vie.",
        con: "Bâtir la leçon sur une situation de vie et respecter les étapes de l'APC." },
      { lib: 'Pratique du jeu bilingue/Intégrité',
        pos: 'Bonne pratique du bilinguisme et intégrité affirmée.',
        moy: 'Pratique du bilinguisme encore timide.',
        neg: 'Bilinguisme absent de la leçon.',
        con: "Intégrer quelques termes clés en anglais dans chaque leçon." },
      { lib: 'Gestion du temps',
        pos: 'Bonne gestion du temps, leçon conduite à son terme.',
        moy: 'Gestion du temps à améliorer, certaines étapes écourtées.',
        neg: 'Mauvaise gestion du temps, leçon inachevée.',
        con: 'Minuter chaque étape de la leçon dans la fiche de préparation.' }
    ]},
    { rub: 'Digitalisation des enseignements', items: [
      { lib: 'Appropriation des ressources du AI DLC',
        pos: 'Bonne appropriation des ressources du AI DLC.',
        moy: 'Appropriation des ressources du AI DLC encore partielle.',
        neg: 'Ressources du AI DLC méconnues.',
        con: 'Se former à l\'usage des ressources du AI DLC.' },
      { lib: 'Exploitation des ressources du AI DLC',
        pos: 'Ressources du AI DLC exploitées avec pertinence dans la leçon.',
        moy: 'Exploitation ponctuelle des ressources du AI DLC.',
        neg: 'Ressources du AI DLC non exploitées dans les leçons.',
        con: 'Intégrer les ressources du AI DLC dans la préparation des leçons.' },
      { lib: 'Régularité dans la production des leçons digitalisées',
        pos: 'Production régulière de leçons digitalisées.',
        moy: 'Production de leçons digitalisées encore irrégulière.',
        neg: 'Aucune leçon digitalisée produite.',
        con: 'Produire au moins une leçon digitalisée par séquence.' },
      { lib: 'Production et Exploitation des simulateurs virtuels IA dans les pratiques pédagogiques',
        pos: 'Production et usage pertinent de simulateurs virtuels et d\'outils d\'IA.',
        moy: 'Usage encore limité des simulateurs virtuels et des outils d\'IA.',
        neg: 'Simulateurs virtuels et outils d\'IA non utilisés.',
        con: 'Intégrer progressivement des simulateurs virtuels et des outils d\'IA dans les pratiques de classe.' }
    ]}
  ];

  var IPR_FLAT = [];
  IPR.forEach(function (r, ri) {
    r.items.forEach(function (it) { it.rub = r.rub; it.ri = ri; IPR_FLAT.push(it); });
  });

  var APPRECIATIONS = [
    { min: 18, lib: 'Excellent' }, { min: 16, lib: 'Très bien' }, { min: 14, lib: 'Bien' },
    { min: 12, lib: 'Assez bien' }, { min: 10, lib: 'Passable' }, { min: -1, lib: 'Insuffisant' }
  ];
  function appreciation(note) {
    if (note === null || note === undefined || isNaN(note)) return '';
    for (var i = 0; i < APPRECIATIONS.length; i++) if (note >= APPRECIATIONS[i].min) return APPRECIATIONS[i].lib;
    return '';
  }

  return {
    NIVEAUX: NIVEAUX, ABREV: ABREV, POINTS: POINTS,
    CENSEUR: CENSEUR, AP: AP, IPR: IPR, IPR_FLAT: IPR_FLAT,
    MAX: { C: CENSEUR.length * 3, I: IPR_FLAT.length * 3, A: AP.length * 3 },
    APPRECIATIONS: APPRECIATIONS, appreciation: appreciation
  };
})();
if (typeof module !== 'undefined') module.exports = REF;
