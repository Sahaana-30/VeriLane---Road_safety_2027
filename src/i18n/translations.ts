import type { CaseStatus, HazardType, Language, RoadUser } from '../types/verilane';

export interface Translations {
  brand: string;
  tagline: string;
  demoLabel: string;
  demoNoticeFull: string;
  nav: {
    home: string;
    report: string;
    map: string;
    measure: string;
    officer: string;
    admin: string;
    more: string;
  };
  controls: {
    lightMode: string;
    darkMode: string;
    language: string;
    signIn: string;
    signOut: string;
    close: string;
    back: string;
    retry: string;
    viewCase: string;
    openMap: string;
    reportSpot: string;
  };
  statuses: Record<CaseStatus, string>;
  hazards: Record<HazardType, string>;
  roadUsers: Record<RoadUser, string>;
  home: {
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    flowTitle: string;
    flowSubtitle: string;
    steps: {
      num: string;
      title: string;
      desc: string;
    }[];
    metricsTitle: string;
    metrics: {
      totalSpots: string;
      provenClosed: string;
      reopened: string;
      avgDrop: string;
    };
    recentTitle: string;
    recentSubtitle: string;
    viewAllMap: string;
    ruleCalloutTitle: string;
    ruleCalloutBody: string;
    emptyTitle: string;
    emptyBody: string;
  };
  report: {
    pageTitle: string;
    pageSubtitle: string;
    locationSection: string;
    useGps: string;
    locating: string;
    gpsDenied: string;
    gpsReady: string;
    pinHint: string;
    cityLabel: string;
    areaLabel: string;
    cityPlaceholder: string;
    areaPlaceholder: string;
    duplicateTitle: string;
    duplicateBody: string;
    duplicateViewBtn: string;
    duplicateAck: string;
    detailsSection: string;
    titleLabel: string;
    titlePlaceholder: string;
    hazardLabel: string;
    roadUserLabel: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    photoSection: string;
    photoHint: string;
    choosePhoto: string;
    removePhoto: string;
    processingPhoto: string;
    metadataRemoved: string;
    compressedSummary: string;
    submitBtn: string;
    submitting: string;
    signInNotice: string;
    signInAndSubmit: string;
    validationTitle: string;
    validationDesc: string;
    validationPlace: string;
    validationUsers: string;
    successTitle: string;
    successBody: string;
    viewSubmittedCase: string;
  };
  map: {
    pageTitle: string;
    pageSubtitle: string;
    filterAll: string;
    allHazards: string;
    searchPlaceholder: string;
    cityJump: string;
    spotsShown: string;
    listToggle: string;
    mapToggle: string;
    emptyTitle: string;
    emptyBody: string;
    resetFilters: string;
    nearMissesLabel: string;
  };
  caseDetail: {
    caseCodeLabel: string;
    locationLabel: string;
    coordinatesLabel: string;
    affectedLabel: string;
    hazardLabel: string;
    reportedByLabel: string;
    proofTitle: string;
    baselineLabel: string;
    postFixLabel: string;
    pendingLabel: string;
    hoursSuffix: string;
    dropLabel: string;
    noDropLabel: string;
    agencyLabel: string;
    actionLabel: string;
    timelineTitle: string;
    qrTitle: string;
    qrSubtitle: string;
    printQr: string;
    shareTitle: string;
    shareSubtitle: string;
    copyLink: string;
    linkCopied: string;
    shareBtn: string;
    notFoundTitle: string;
    notFoundBody: string;
    backToMap: string;
  };
  shells: {
    comingSoonNote: string;
    measureTitle: string;
    measureSubtitle: string;
    measureQueueTitle: string;
    measureProtocolSteps: string[];
    officerTitle: string;
    officerSubtitle: string;
    officerAssignedTitle: string;
    officerReopenedLabel: string;
    officerPendingLabel: string;
    adminTitle: string;
    adminSubtitle: string;
    adminGovernanceTitle: string;
    adminGovernanceBody: string;
    adminRoleStatus: string;
    adminNotSignedIn: string;
  };
  footer: {
    note: string;
    privacy: string;
    dataLabel: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: 'VeriLane',
    tagline: 'Fixed means proven.',
    demoLabel: 'Demo data',
    demoNoticeFull: 'Demo data — illustrative road safety case for preview',
    nav: {
      home: 'Home',
      report: 'Report',
      map: 'Map',
      measure: 'Measure',
      officer: 'Officer',
      admin: 'Admin',
      more: 'More',
    },
    controls: {
      lightMode: 'Light',
      darkMode: 'Dark',
      language: 'Language',
      signIn: 'Sign in',
      signOut: 'Sign out',
      close: 'Close',
      back: 'Back',
      retry: 'Try again',
      viewCase: 'View case',
      openMap: 'Open map',
      reportSpot: 'Report a spot',
    },
    statuses: {
      reported: 'Reported',
      measured: 'Measured',
      action_assigned: 'Action assigned',
      remeasured: 'Re-measured',
      closed: 'Closed',
      reopened: 'Reopened',
    },
    hazards: {
      pothole: 'Pothole / broken surface',
      faded_crossing: 'Faded pedestrian crossing',
      blind_turn: 'Blind turn / blocked view',
      poor_lighting: 'Dark / unlit stretch',
      speeding_zone: 'Speeding / slip lane risk',
      waterlogging: 'Waterlogging / skid risk',
      encroachment: 'Blocked footpath',
      broken_signal: 'Faulty signal / warning',
    },
    roadUsers: {
      two_wheelers: 'Two-wheeler riders',
      pedestrians: 'Pedestrians',
      cyclists: 'Cyclists',
      all_vulnerable: 'All vulnerable users',
    },
    home: {
      eyebrow: 'Civic road safety across India',
      heroTitle: 'A dangerous road spot is not fixed until near-misses fall.',
      heroSubtitle:
        'VeriLane helps citizens, volunteers, and city engineers protect two-wheeler riders and pedestrians through transparent before-and-after proof.',
      primaryCta: 'Report a spot',
      secondaryCta: 'Explore public map',
      flowTitle: 'The 5-step proof flow',
      flowSubtitle:
        'No silent closures. Every reported spot moves through visible field checks before it earns a verdict.',
      steps: [
        {
          num: '01',
          title: 'Report',
          desc: 'Pin the hazard with GPS and a privacy-cleaned photo.',
        },
        {
          num: '02',
          title: 'Measure',
          desc: 'Log baseline near-misses during peak traffic hours.',
        },
        {
          num: '03',
          title: 'Act',
          desc: 'Assign a clear engineering fix to the ward agency.',
        },
        {
          num: '04',
          title: 'Re-measure',
          desc: 'Repeat the exact same count after the work is done.',
        },
        {
          num: '05',
          title: 'Verdict',
          desc: 'Close only when conflicts fall — otherwise reopen.',
        },
      ],
      metricsTitle: 'Current snapshot',
      metrics: {
        totalSpots: 'Tracked spots',
        provenClosed: 'Proven closed',
        reopened: 'Reopened for rework',
        avgDrop: 'Avg. conflict drop',
      },
      recentTitle: 'Featured safety cases',
      recentSubtitle: 'Inspect real lifecycle timelines, before-and-after counts, and printable QR notices.',
      viewAllMap: 'View all on map',
      ruleCalloutTitle: 'Why VeriLane reopens weak repairs',
      ruleCalloutBody:
        'Repainting a faded crossing or filling a pothole with loose gravel rarely lasts. When post-fix near-misses remain high, VeriLane reopens the case in public view until safer geometry is built.',
      emptyTitle: 'No cases available yet',
      emptyBody: 'Report the first road hazard in your neighbourhood to get started.',
    },
    report: {
      pageTitle: 'Report a dangerous spot',
      pageSubtitle:
        'Share exact location, hazard type, and who is most at risk. Location metadata is stripped automatically from any uploaded photo.',
      locationSection: '1. Pin the location',
      useGps: 'Use my GPS',
      locating: 'Locating…',
      gpsDenied: 'Could not read GPS location. Tap directly on the map below to place the pin.',
      gpsReady: 'Location pin updated.',
      pinHint: 'Tap anywhere on the map or drag the amber marker to place the exact hazard spot.',
      cityLabel: 'City',
      areaLabel: 'Road or landmark',
      cityPlaceholder: 'e.g. Chennai',
      areaPlaceholder: 'e.g. Velachery Main Road near bus bay',
      duplicateTitle: 'Similar spot found within 50 m',
      duplicateBody: 'Check this existing case before filing a duplicate report.',
      duplicateViewBtn: 'Open existing case',
      duplicateAck: 'This is a distinct hazard — submit anyway',
      detailsSection: '2. Describe the hazard',
      titleLabel: 'Short headline',
      titlePlaceholder: 'e.g. Unlit curve with loose gravel near school gate',
      hazardLabel: 'Hazard type',
      roadUserLabel: 'Road users affected',
      descriptionLabel: 'What happens here?',
      descriptionPlaceholder:
        'Explain when the risk peaks, how riders or pedestrians swerve/brake, and any sightline problems.',
      photoSection: '3. Optional photo (privacy-cleaned)',
      photoHint:
        'Photos are compressed in your browser and re-encoded so all GPS/EXIF camera metadata is removed before upload.',
      choosePhoto: 'Choose photo',
      removePhoto: 'Remove',
      processingPhoto: 'Compressing & stripping metadata…',
      metadataRemoved: 'Location metadata removed',
      compressedSummary: 'Compressed from',
      submitBtn: 'Submit report',
      submitting: 'Saving report…',
      signInNotice: 'Sign in with Google to verify and publish your report to the public map. Your email is never shown publicly.',
      signInAndSubmit: 'Sign in with Google',
      validationTitle: 'Please enter a short headline (at least 4 characters).',
      validationDesc: 'Please describe the hazard (at least 10 characters).',
      validationPlace: 'Please enter both city and road or landmark.',
      validationUsers: 'Select at least one road user group affected.',
      successTitle: 'Report submitted',
      successBody: 'Your spot is now live on the public map and ready for baseline measurement.',
      viewSubmittedCase: 'Open case detail',
    },
    map: {
      pageTitle: 'Public safety map',
      pageSubtitle: 'OpenStreetMap view of reported, measured, closed, and reopened road spots.',
      filterAll: 'All statuses',
      allHazards: 'All hazards',
      searchPlaceholder: 'Search city, road, or case ID…',
      cityJump: 'Jump to city',
      spotsShown: 'spots shown',
      listToggle: 'List',
      mapToggle: 'Map',
      emptyTitle: 'No spots match your filters',
      emptyBody: 'Try switching back to all statuses or clearing your search.',
      resetFilters: 'Reset filters',
      nearMissesLabel: 'Near-misses',
    },
    caseDetail: {
      caseCodeLabel: 'Case ID',
      locationLabel: 'Location',
      coordinatesLabel: 'Coordinates',
      affectedLabel: 'Users affected',
      hazardLabel: 'Hazard type',
      reportedByLabel: 'Submitted by',
      proofTitle: 'Before vs. after proof',
      baselineLabel: 'Baseline count',
      postFixLabel: 'Post-fix count',
      pendingLabel: 'Pending re-measure',
      hoursSuffix: 'obs. hrs',
      dropLabel: 'measured drop',
      noDropLabel: 'insufficient drop — reopened',
      agencyLabel: 'Assigned agency',
      actionLabel: 'Engineering action',
      timelineTitle: 'Status timeline',
      qrTitle: 'Field QR notice',
      qrSubtitle: 'Print and post near the spot so commuters can scan, inspect proof, and share updates.',
      printQr: 'Print QR sheet',
      shareTitle: 'Share this case',
      shareSubtitle: 'Send this direct link to ward officers, local associations, or riders.',
      copyLink: 'Copy link',
      linkCopied: 'Link copied',
      shareBtn: 'Share',
      notFoundTitle: 'Case not found',
      notFoundBody: 'This report may have been removed or the link is incomplete.',
      backToMap: 'Back to public map',
    },
    shells: {
      comingSoonNote: 'Navigation shell active — full interactive workflow lands in the next phase.',
      measureTitle: 'Measure near-misses',
      measureSubtitle:
        'Consistent observation windows turn citizen reports into comparable before-and-after safety evidence.',
      measureQueueTitle: 'Spots ready for counting',
      measureProtocolSteps: [
        'Observe during the exact peak hour noted in the report (same weekday window).',
        'Count sudden braking, sharp swerves, and pedestrian jump-backs over 3–4 hours.',
        'Repeat the identical window after municipal repair to calculate a fair verdict.',
      ],
      officerTitle: 'Officer dashboard',
      officerSubtitle:
        'Track ward work orders, review reopened fixes, and prioritize spots affecting the most vulnerable riders.',
      officerAssignedTitle: 'Active municipal queue',
      officerReopenedLabel: 'Needs stronger fix',
      officerPendingLabel: 'Awaiting assignment',
      adminTitle: 'Admin governance',
      adminSubtitle:
        'Oversee city data integrity, observer permissions, and language standards across VeriLane.',
      adminGovernanceTitle: 'Security & public data separation',
      adminGovernanceBody:
        'Public case documents contain zero personal emails or phone numbers. Account profiles stay isolated with role-based access rules enforced in Firestore.',
      adminRoleStatus: 'Current session',
      adminNotSignedIn: 'Not signed in',
    },
    footer: {
      note: 'VeriLane — Fixed means proven.',
      privacy: 'EXIF & GPS metadata stripped from photos before upload.',
      dataLabel: 'Sample records are clearly marked "Demo data".',
    },
  },
  ta: {
    brand: 'VeriLane',
    tagline: 'நிரூபிக்கப்பட்டால்தான் சரிசெய்யப்பட்டது.',
    demoLabel: 'மாதிரித் தரவு',
    demoNoticeFull: 'மாதிரித் தரவு (Demo data) — செயல்முறைக் காட்சிப் பதிவு',
    nav: {
      home: 'முகப்பு',
      report: 'புகார்',
      map: 'வரைபடம்',
      measure: 'அளவீடு',
      officer: 'அதிகாரி',
      admin: 'நிர்வாகம்',
      more: 'மேலும்',
    },
    controls: {
      lightMode: 'ஒளி',
      darkMode: 'இருள்',
      language: 'மொழி',
      signIn: 'உள்நுழைக',
      signOut: 'வெளியேறு',
      close: 'மூடு',
      back: 'பின்செல்',
      retry: 'மீண்டும் முயல்க',
      viewCase: 'விவரம் காண்க',
      openMap: 'வரைபடம் திற',
      reportSpot: 'இடத்தைப் புகாரளி',
    },
    statuses: {
      reported: 'புகாரளிக்கப்பட்டது',
      measured: 'அளவிடப்பட்டது',
      action_assigned: 'பணி ஒதுக்கப்பட்டது',
      remeasured: 'மீண்டும் அளவிடப்பட்டது',
      closed: 'முடிக்கப்பட்டது',
      reopened: 'மீண்டும் திறக்கப்பட்டது',
    },
    hazards: {
      pothole: 'சாலைப் பள்ளம் / உடைந்த பகுதி',
      faded_crossing: 'மங்கிய பாதசாரி கடவு',
      blind_turn: 'மறைவான திருப்பம்',
      poor_lighting: 'இருண்ட / விளக்கில்லாத சாலை',
      speeding_zone: 'அதிவேகத் திருப்ப அபாயம்',
      waterlogging: 'தண்ணீர் தேக்கம் / வழுக்கல்',
      encroachment: 'ஆக்கிரமிக்கப்பட்ட நடைபாதை',
      broken_signal: 'பழுதான சிக்னல் / எச்சரிக்கை',
    },
    roadUsers: {
      two_wheelers: 'இருசக்கர வாகன ஓட்டிகள்',
      pedestrians: 'பாதசாரிகள்',
      cyclists: 'மிதிவண்டி ஓட்டிகள்',
      all_vulnerable: 'அனைத்துப் பயணிகள்',
    },
    home: {
      eyebrow: 'இந்தியா முழுவதும் சாலைப் பாதுகாப்பு',
      heroTitle: 'அருகில் விபத்துகள் குறையும் வரை எந்த இடமும் சரிசெய்யப்பட்டதல்ல.',
      heroSubtitle:
        'இருசக்கர வாகன ஓட்டிகள் மற்றும் பாதசாரிகளைக் காக்க, முன்-பின் அளவீட்டுச் சான்றுகளுடன் செயல்படும் பொதுத் தளம்.',
      primaryCta: 'இடத்தைப் புகாரளி',
      secondaryCta: 'பொது வரைபடத்தைப் பார்',
      flowTitle: '5-படி நிரூபணச் செயல்முறை',
      flowSubtitle:
        'ஆதாரமில்லாத மூடுதல் இல்லை. ஒவ்வொரு புகாரும் நேரடி அளவீடுகளைக் கடந்தே முடிவு செய்யப்படும்.',
      steps: [
        { num: '01', title: 'புகார்', desc: 'GPS இடக்குறியீடு மற்றும் பாதுகாப்பான புகைப்படத்துடன் பதிவு.' },
        { num: '02', title: 'அளவீடு', desc: 'நெரிசல் நேர விபத்து நெருக்கங்களைக் கணக்கிடுதல்.' },
        { num: '03', title: 'நடவடிக்கை', desc: 'மாநகராட்சிக்குத் தெளிவான பொறியியல் பணி ஒதுக்கீடு.' },
        { num: '04', title: 'மறு அளவீடு', desc: 'பணி முடிந்ததும் அதே நேரத்தில் மீண்டும் கணக்கீடு.' },
        { num: '05', title: 'தீர்ப்பு', desc: 'அபாயம் குறைந்தால் மூடுதல்; இல்லையேல் மீண்டும் திறப்பு.' },
      ],
      metricsTitle: 'தற்போதைய சுருக்கம்',
      metrics: {
        totalSpots: 'கண்காணிக்கப்படும் இடங்கள்',
        provenClosed: 'நிரூபித்து மூடப்பட்டவை',
        reopened: 'மீண்டும் திறக்கப்பட்டவை',
        avgDrop: 'சராசரி அபாயக் குறைவு',
      },
      recentTitle: 'முக்கிய பாதுகாப்பு வழக்குகள்',
      recentSubtitle: 'நிலை வரலாறு, முன்-பின் எண்ணிக்கைகள் மற்றும் QR அறிவிப்புகளைப் பார்வையிடுக.',
      viewAllMap: 'அனைத்தையும் வரைபடத்தில் பார்',
      ruleCalloutTitle: 'பலவீனமான சீரமைப்புகள் ஏன் மீண்டும் திறக்கப்படுகின்றன?',
      ruleCalloutBody:
        'சாதாரண வண்ணம் பூசுதல் அல்லது தற்காலிகப் பள்ளம் மூடுதல் நீடிக்காது. மறு அளவீட்டிலும் அபாயம் தொடர்ந்தால் வழக்கு மீண்டும் திறக்கப்படும்.',
      emptyTitle: 'பதிவுகள் இல்லை',
      emptyBody: 'உங்கள் பகுதியின் முதல் அபாய இடத்தைப் புகாரளிக்கவும்.',
    },
    report: {
      pageTitle: 'ஆபத்தான இடத்தைப் புகாரளி',
      pageSubtitle:
        'இடம், ஆபத்து வகை மற்றும் பாதிக்கப்படும் பயணிகளைப் பதிவு செய்க. புகைப்படத்தின் இருப்பிடத் தரவு தானாக நீக்கப்படும்.',
      locationSection: '1. இடத்தைக் குறிக்கவும்',
      useGps: 'என் GPS இடம்',
      locating: 'தேடுகிறது…',
      gpsDenied: 'GPS பெற முடியவில்லை. கீழேயுள்ள வரைபடத்தில் நேரடியாகத் தட்டவும்.',
      gpsReady: 'இடக்குறி புதுப்பிக்கப்பட்டது.',
      pinHint: 'சரியான இடத்தைக் குறிக்க வரைபடத்தில் தட்டவும் அல்லது குறிப்பானை நகர்த்தவும்.',
      cityLabel: 'நகரம்',
      areaLabel: 'சாலை / அடையாளம்',
      cityPlaceholder: 'எ.கா. சென்னை',
      areaPlaceholder: 'எ.கா. வேளச்சேரி முதன்மை சாலை',
      duplicateTitle: '50 மீட்டருக்குள் இதே போன்ற பதிவு உள்ளது',
      duplicateBody: 'புதிய புகார் அனுப்பும் முன் இந்தப் பதிவைப் பார்வையிடவும்.',
      duplicateViewBtn: 'இருக்கும் வழக்கைத் திற',
      duplicateAck: 'இது வேறு ஆபத்து — தொடர்ந்து சமர்ப்பிக்கவும்',
      detailsSection: '2. ஆபத்து விவரங்கள்',
      titleLabel: 'சுருக்கத் தலைப்பு',
      titlePlaceholder: 'எ.கா. பள்ளி அருகே விளக்கில்லாத திருப்பம்',
      hazardLabel: 'ஆபத்து வகை',
      roadUserLabel: 'பாதிக்கப்படும் பயணிகள்',
      descriptionLabel: 'இங்கு என்ன நடக்கிறது?',
      descriptionPlaceholder: 'நெரிசல் நேரம் மற்றும் பயணிகள் சந்திக்கும் ஆபத்தை விவரிக்கவும்.',
      photoSection: '3. புகைப்படம் (விருப்பத்தேர்வு)',
      photoHint:
        'புகைப்படம் சுருக்கப்பட்டு, அனைத்து GPS மற்றும் கேமரா தகவல்களும் பதிவேற்றுவதற்கு முன்பே நீக்கப்படும்.',
      choosePhoto: 'புகைப்படம் தேர்ந்தெடு',
      removePhoto: 'நீக்கு',
      processingPhoto: 'சுருக்கி தரவு நீக்கப்படுகிறது…',
      metadataRemoved: 'இருப்பிடத் தகவல் நீக்கப்பட்டது',
      compressedSummary: 'சுருக்கப்பட்டது:',
      submitBtn: 'புகாரைச் சமர்ப்பி',
      submitting: 'சேமிக்கிறது…',
      signInNotice: 'பொது வரைபடத்தில் பதிவிட Google கணக்கில் உள்நுழையவும். உங்கள் மின்னஞ்சல் பொதுவில் காட்டப்படாது.',
      signInAndSubmit: 'Google மூலம் உள்நுழைக',
      validationTitle: 'குறைந்தது 4 எழுத்துகள் கொண்ட தலைப்பை உள்ளிடவும்.',
      validationDesc: 'குறைந்தது 10 எழுத்துகளில் ஆபத்தை விவரிக்கவும்.',
      validationPlace: 'நகரம் மற்றும் சாலைப் பெயரை உள்ளிடவும்.',
      validationUsers: 'குறைந்தது ஒரு பயணியர் வகையைத் தேர்ந்தெடுக்கவும்.',
      successTitle: 'புகார் பதிவு செய்யப்பட்டது',
      successBody: 'உங்கள் இடம் இப்போது பொது வரைபடத்தில் அளவீட்டிற்குத் தயாராக உள்ளது.',
      viewSubmittedCase: 'வழக்கு விவரத்தைத் திற',
    },
    map: {
      pageTitle: 'பொதுப் பாதுகாப்பு வரைபடம்',
      pageSubtitle: 'OpenStreetMap மூலம் புகாரளிக்கப்பட்ட மற்றும் சரிசெய்யப்பட்ட இடங்கள்.',
      filterAll: 'அனைத்து நிலைகள்',
      allHazards: 'அனைத்து ஆபத்துகள்',
      searchPlaceholder: 'நகரம், சாலை, வழக்கு எண்…',
      cityJump: 'நகரத்திற்குச் செல்',
      spotsShown: 'இடங்கள்',
      listToggle: 'பட்டியல்',
      mapToggle: 'வரைபடம்',
      emptyTitle: 'பொருந்தும் இடங்கள் இல்லை',
      emptyBody: 'வடிகட்டிகளை மீட்டமைத்து மீண்டும் பார்க்கவும்.',
      resetFilters: 'வடிகட்டிகளை நீக்கு',
      nearMissesLabel: 'நெருங்கிய விபத்துகள்',
    },
    caseDetail: {
      caseCodeLabel: 'வழக்கு எண்',
      locationLabel: 'இடம்',
      coordinatesLabel: 'ஆயத்தொலைவுகள்',
      affectedLabel: 'பாதிக்கப்படுபவர்கள்',
      hazardLabel: 'ஆபத்து வகை',
      reportedByLabel: 'பதிவிட்டவர்',
      proofTitle: 'முன் மற்றும் பின் சான்று',
      baselineLabel: 'தொடக்க எண்ணிக்கை',
      postFixLabel: 'சீரமைப்பிற்குப் பின்',
      pendingLabel: 'மறு அளவீடு நிலுவையில்',
      hoursSuffix: 'மணி நேரம்',
      dropLabel: 'குறைவு',
      noDropLabel: 'போதுமான குறைவு இல்லை — மீண்டும் திறக்கப்பட்டது',
      agencyLabel: 'பொறுப்புத் துறை',
      actionLabel: 'மேற்கொண்ட பணி',
      timelineTitle: 'நிலை காலவரிசை',
      qrTitle: 'கள QR அறிவிப்பு',
      qrSubtitle: 'இவ்விடத்தில் ஒட்ட QR குறியீட்டை அச்சிடவும்; பயணிகள் சான்றுகளை உடனே பார்க்கலாம்.',
      printQr: 'QR அச்சிடு',
      shareTitle: 'இவ்வழக்கைப் பகிர்',
      shareSubtitle: 'அதிகாரிகள் அல்லது குடியிருப்பாளர் சங்கங்களுக்கு இணைப்பை அனுப்பவும்.',
      copyLink: 'இணைப்பை நகலெடு',
      linkCopied: 'நகலெடுக்கப்பட்டது',
      shareBtn: 'பகிர்',
      notFoundTitle: 'வழக்கு கிடைக்கவில்லை',
      notFoundBody: 'இந்த இணைப்பு முழுமையற்றதாகவோ நீக்கப்பட்டதாகவோ இருக்கலாம்.',
      backToMap: 'வரைபடத்திற்குத் திரும்பு',
    },
    shells: {
      comingSoonNote: 'வழிசெலுத்தல் கட்டமைப்பு தயார் — முழு வசதிகள் அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      measureTitle: 'விபத்து நெருக்க அளவீடு',
      measureSubtitle: 'நிலையான நேரக் கணக்கீடுகள் புகார்களை நம்பகமான சான்றுகளாக மாற்றுகின்றன.',
      measureQueueTitle: 'அளவிட வேண்டிய இடங்கள்',
      measureProtocolSteps: [
        'புகாரில் குறிப்பிடப்பட்ட அதே நெரிசல் நேரத்தில் கண்காணிக்கவும்.',
        'திடீர் பிரேக்கிங் மற்றும் ஆபத்தான விலகல்களை 3–4 மணி நேரம் கணக்கிடவும்.',
        'சீரமைப்புக்குப் பின் அதே நேரத்தில் மீண்டும் அளவிடவும்.',
      ],
      officerTitle: 'அதிகாரிப் பலகை',
      officerSubtitle: 'பணிகள், மீண்டும் திறக்கப்பட்ட இடங்கள் மற்றும் முன்னுரிமைகளைக் கண்காணிக்கவும்.',
      officerAssignedTitle: 'செயலில் உள்ள பணிகள்',
      officerReopenedLabel: 'வலுவான சீரமைப்பு தேவை',
      officerPendingLabel: 'ஒதுக்கீடு நிலுவையில்',
      adminTitle: 'நிர்வாக அமைப்பு',
      adminSubtitle: 'தரவுப் பாதுகாப்பு, அனுமதிகள் மற்றும் மொழித் தரத்தை நிர்வகிக்கவும்.',
      adminGovernanceTitle: 'தனியுரிமை மற்றும் பாதுகாப்பு',
      adminGovernanceBody:
        'பொதுப் பதிவுகளில் மின்னஞ்சல் அல்லது தொலைபேசி எண்கள் இல்லை. பயனர் சுயவிவரங்கள் தனிப்பட்ட முறையில் பாதுகாக்கப்படுகின்றன.',
      adminRoleStatus: 'தற்போதைய அமர்வு',
      adminNotSignedIn: 'உள்நுழையவில்லை',
    },
    footer: {
      note: 'VeriLane — நிரூபிக்கப்பட்டால்தான் சரிசெய்யப்பட்டது.',
      privacy: 'புகைப்படங்களின் இருப்பிடத் தரவு பதிவேற்றுவதற்கு முன் நீக்கப்படுகிறது.',
      dataLabel: 'மாதிரிப் பதிவுகள் "மாதிரித் தரவு" எனக் குறிக்கப்பட்டுள்ளன.',
    },
  },
  hi: {
    brand: 'VeriLane',
    tagline: 'साफ़ सबूत ही असली सुधार है।',
    demoLabel: 'डेमो डेटा',
    demoNoticeFull: 'डेमो डेटा (Demo data) — दिखाने के लिए उदाहरण रिकॉर्ड',
    nav: {
      home: 'होम',
      report: 'रिपोर्ट',
      map: 'नक्शा',
      measure: 'मापन',
      officer: 'अधिकारी',
      admin: 'प्रशासन',
      more: 'और',
    },
    controls: {
      lightMode: 'लाइट',
      darkMode: 'डार्क',
      language: 'भाषा',
      signIn: 'साइन इन',
      signOut: 'साइन आउट',
      close: 'बंद करें',
      back: 'वापस',
      retry: 'फिर कोशिश करें',
      viewCase: 'केस देखें',
      openMap: 'नक्शा खोलें',
      reportSpot: 'जगह रिपोर्ट करें',
    },
    statuses: {
      reported: 'रिपोर्ट किया गया',
      measured: 'मापा गया',
      action_assigned: 'कार्य सौंपा गया',
      remeasured: 'दोबारा मापा गया',
      closed: 'बंद (प्रमाणित)',
      reopened: 'दोबारा खोला गया',
    },
    hazards: {
      pothole: 'गड्ढा / टूटी सड़क',
      faded_crossing: 'धुँधली ज़ेब्रा क्रॉसिंग',
      blind_turn: 'अंधा मोड़ / रुकी दृष्टि',
      poor_lighting: 'अँधेरा / बिना रोशनी वाली सड़क',
      speeding_zone: 'तेज़ गति मोड़ जोखिम',
      waterlogging: 'जलभराव / फिसलन',
      encroachment: 'बंद फुटपाथ',
      broken_signal: 'खराब सिग्नल / चेतावनी',
    },
    roadUsers: {
      two_wheelers: 'दोपहिया चालक',
      pedestrians: 'पैदल यात्री',
      cyclists: 'साइकिल चालक',
      all_vulnerable: 'सभी असुरक्षित यात्री',
    },
    home: {
      eyebrow: 'भारत में नागरिक सड़क सुरक्षा',
      heroTitle: 'जब तक नज़दीकी दुर्घटनाएँ कम न हों, कोई जगह ठीक नहीं मानी जाएगी।',
      heroSubtitle:
        'VeriLane नागरिकों और इंजीनियरों को दोपहिया चालकों व पैदल यात्रियों की सुरक्षा के लिए स्पष्ट पहले-और-बाद के सबूत देने में मदद करता है।',
      primaryCta: 'जगह रिपोर्ट करें',
      secondaryCta: 'सार्वजनिक नक्शा देखें',
      flowTitle: '5-चरणीय प्रमाण प्रक्रिया',
      flowSubtitle:
        'बिना सबूत कोई केस बंद नहीं होता। हर रिपोर्ट खुले निरीक्षण से गुज़रती है।',
      steps: [
        { num: '01', title: 'रिपोर्ट', desc: 'GPS पिन और गोपनीयता-साफ़ फोटो के साथ सूचना।' },
        { num: '02', title: 'मापन', desc: 'पीक समय में नज़दीकी दुर्घटनाओं की शुरुआती गिनती।' },
        { num: '03', title: 'कार्रवाई', desc: 'संबंधित विभाग को स्पष्ट मरम्मत कार्य सौंपा जाता है।' },
        { num: '04', title: 'पुनः मापन', desc: 'काम पूरा होने के बाद ठीक उसी समय दोबारा गिनती।' },
        { num: '05', title: 'निर्णय', desc: 'ख़तरा कम होने पर ही बंद; वरना केस दोबारा खुलेगा।' },
      ],
      metricsTitle: 'वर्तमान झलक',
      metrics: {
        totalSpots: 'दर्ज स्थान',
        provenClosed: 'प्रमाणित रूप से बंद',
        reopened: 'दोबारा खुले केस',
        avgDrop: 'औसत जोखिम कमी',
      },
      recentTitle: 'प्रमुख सुरक्षा मामले',
      recentSubtitle: 'स्टेटस टाइमलाइन, पहले-बाद की गिनती और प्रिंट करने योग्य QR देखें।',
      viewAllMap: 'नक्शे पर सभी देखें',
      ruleCalloutTitle: 'कमज़ोर मरम्मत को दोबारा क्यों खोला जाता है?',
      ruleCalloutBody:
        'केवल पेंट या अस्थायी भराव लंबे समय तक नहीं टिकता। यदि दोबारा मापन में भी जोखिम ऊँचा रहे, तो VeriLane केस सार्वजनिक रूप से फिर खोल देता है।',
      emptyTitle: 'अभी कोई मामला नहीं है',
      emptyBody: 'शुरुआत करने के लिए अपने इलाके की पहली खतरनाक जगह रिपोर्ट करें।',
    },
    report: {
      pageTitle: 'खतरनाक जगह रिपोर्ट करें',
      pageSubtitle:
        'सटीक जगह, ख़तरे का प्रकार और प्रभावित यात्री चुनें। अपलोड की गई फोटो से लोकेशन मेटाडेटा अपने-आप हटा दिया जाता है।',
      locationSection: '1. लोकेशन पिन करें',
      useGps: 'मेरा GPS उपयोग करें',
      locating: 'खोज रहे हैं…',
      gpsDenied: 'GPS नहीं मिल सका। नीचे नक्शे पर सीधे टैप करके पिन रखें।',
      gpsReady: 'लोकेशन पिन अपडेट हुई।',
      pinHint: 'सटीक जगह चुनने के लिए नक्शे पर टैप करें या मार्कर खींचें।',
      cityLabel: 'शहर',
      areaLabel: 'सड़क या पहचान चिह्न',
      cityPlaceholder: 'जैसे बेंगलुरु',
      areaPlaceholder: 'जैसे इंदिरानगर 100 फीट रोड',
      duplicateTitle: '50 मीटर के भीतर मिलती-जुलती रिपोर्ट मिली',
      duplicateBody: 'डुप्लिकेट रिपोर्ट से पहले इस मौजूदा केस को देखें।',
      duplicateViewBtn: 'मौजूदा केस खोलें',
      duplicateAck: 'यह अलग ख़तरा है — फिर भी सबमिट करें',
      detailsSection: '2. ख़तरे का विवरण',
      titleLabel: 'संक्षिप्त शीर्षक',
      titlePlaceholder: 'जैसे स्कूल गेट के पास बिना लाइट का मोड़',
      hazardLabel: 'ख़तरे का प्रकार',
      roadUserLabel: 'प्रभावित यात्री',
      descriptionLabel: 'यहाँ क्या होता है?',
      descriptionPlaceholder: 'किस समय जोखिम बढ़ता है और वाहन या पैदल यात्री कैसे बचकर निकलते हैं, लिखें।',
      photoSection: '3. वैकल्पिक फोटो (मेटाडेटा मुक्त)',
      photoHint:
        'फोटो ब्राउज़र में ही कंप्रेस होती है और अपलोड से पहले उसका सभी GPS/EXIF कैमरा डेटा हटा दिया जाता है।',
      choosePhoto: 'फोटो चुनें',
      removePhoto: 'हटाएँ',
      processingPhoto: 'कंप्रेस और मेटाडेटा हटाया जा रहा है…',
      metadataRemoved: 'लोकेशन मेटाडेटा हटाया गया',
      compressedSummary: 'कंप्रेस किया गया:',
      submitBtn: 'रिपोर्ट सबमिट करें',
      submitting: 'सेव हो रहा है…',
      signInNotice: 'सार्वजनिक नक्शे पर रिपोर्ट जोड़ने के लिए Google से साइन इन करें। आपका ईमेल कभी सार्वजनिक नहीं दिखाया जाता।',
      signInAndSubmit: 'Google से साइन इन करें',
      validationTitle: 'कम से कम 4 अक्षरों का शीर्षक लिखें।',
      validationDesc: 'कम से कम 10 अक्षरों में विवरण लिखें।',
      validationPlace: 'शहर और सड़क का नाम दोनों दर्ज करें।',
      validationUsers: 'कम से कम एक यात्री समूह चुनें।',
      successTitle: 'रिपोर्ट दर्ज हो गई',
      successBody: 'आपकी जगह सार्वजनिक नक्शे पर लाइव है और शुरुआती मापन के लिए तैयार है।',
      viewSubmittedCase: 'केस विवरण खोलें',
    },
    map: {
      pageTitle: 'सार्वजनिक सुरक्षा नक्शा',
      pageSubtitle: 'OpenStreetMap पर रिपोर्ट, मापन, बंद और दोबारा खोले गए सड़क स्थान।',
      filterAll: 'सभी स्थितियाँ',
      allHazards: 'सभी ख़तरे',
      searchPlaceholder: 'शहर, सड़क या केस ID खोजें…',
      cityJump: 'शहर चुनें',
      spotsShown: 'स्थान दिखे',
      listToggle: 'सूची',
      mapToggle: 'नक्शा',
      emptyTitle: 'कोई स्थान मेल नहीं खाता',
      emptyBody: 'सभी स्थितियाँ चुनें या खोज साफ़ करें।',
      resetFilters: 'फ़िल्टर रीसेट करें',
      nearMissesLabel: 'नज़दीकी दुर्घटनाएँ',
    },
    caseDetail: {
      caseCodeLabel: 'केस ID',
      locationLabel: 'स्थान',
      coordinatesLabel: 'निर्देशांक',
      affectedLabel: 'प्रभावित यात्री',
      hazardLabel: 'ख़तरे का प्रकार',
      reportedByLabel: 'रिपोर्टकर्ता',
      proofTitle: 'पहले और बाद का सबूत',
      baselineLabel: 'शुरुआती गिनती',
      postFixLabel: 'मरम्मत के बाद',
      pendingLabel: 'पुनः मापन शेष',
      hoursSuffix: 'घंटे',
      dropLabel: 'कमी दर्ज',
      noDropLabel: 'पर्याप्त कमी नहीं — दोबारा खोला गया',
      agencyLabel: 'सौंपा गया विभाग',
      actionLabel: 'मरम्मत कार्य',
      timelineTitle: 'स्टेटस टाइमलाइन',
      qrTitle: 'साइट QR नोटिस',
      qrSubtitle: 'प्रिंट कर जगह पर लगाएँ ताकि यात्री सबूत देख सकें और शेयर कर सकें।',
      printQr: 'QR प्रिंट करें',
      shareTitle: 'इस केस को साझा करें',
      shareSubtitle: 'वार्ड अधिकारी, स्थानीय समूह या यात्रियों को सीधा लिंक भेजें।',
      copyLink: 'लिंक कॉपी करें',
      linkCopied: 'कॉपी हो गया',
      shareBtn: 'शेयर',
      notFoundTitle: 'केस नहीं मिला',
      notFoundBody: 'यह लिंक अधूरा है या रिपोर्ट हटाई जा चुकी है।',
      backToMap: 'नक्शे पर लौटें',
    },
    shells: {
      comingSoonNote: 'नेविगेशन तैयार है — पूरा इंटरैक्टिव वर्कफ़्लो अगले चरण में जोड़ा जाएगा।',
      measureTitle: 'नज़दीकी दुर्घटना मापन',
      measureSubtitle: 'समान समय की गिनती नागरिक रिपोर्ट को भरोसेमंद सबूत में बदलती है।',
      measureQueueTitle: 'मापन के लिए तैयार स्थान',
      measureProtocolSteps: [
        'रिपोर्ट में बताए गए उसी पीक समय पर निरीक्षण करें।',
        '3–4 घंटे में अचानक ब्रेक, तेज़ मोड़ और पैदल यात्रियों की ठिठकन गिनें।',
        'मरम्मत के बाद ठीक उसी समय पर दोबारा गिनती दोहराएँ।',
      ],
      officerTitle: 'अधिकारी डैशबोर्ड',
      officerSubtitle: 'वार्ड कार्य आदेश देखें, दोबारा खोले गए केस जाँचें और प्राथमिकता तय करें।',
      officerAssignedTitle: 'सक्रिय कार्य सूची',
      officerReopenedLabel: 'बेहतर सुधार आवश्यक',
      officerPendingLabel: 'असाइनमेंट शेष',
      adminTitle: 'प्रशासन नियंत्रण',
      adminSubtitle: 'डेटा की शुद्धता, अनुमतियाँ और भाषा मानक नियंत्रित करें।',
      adminGovernanceTitle: 'गोपनीयता व सुरक्षा पृथक्करण',
      adminGovernanceBody:
        'सार्वजनिक केस डेटा में कोई ईमेल या फोन नंबर नहीं होता। यूज़र प्रोफ़ाइल Firestore नियमों से सुरक्षित अलग रहती हैं।',
      adminRoleStatus: 'वर्तमान सत्र',
      adminNotSignedIn: 'साइन इन नहीं है',
    },
    footer: {
      note: 'VeriLane — साफ़ सबूत ही असली सुधार है।',
      privacy: 'अपलोड से पहले फोटो का EXIF/GPS मेटाडेटा हटाया जाता है।',
      dataLabel: 'उदाहरण रिकॉर्ड पर स्पष्ट "डेमो डेटा" लिखा है।',
    },
  },
};
