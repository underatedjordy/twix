// Strings: [english, arabic]. {name} placeholders.
const S = {
  noPerm: ['You do not have permission to use this command.', 'ليس لديك صلاحية لاستخدام هذا الأمر.'],
  wrongChannel: ['Please use this in {channels}.', 'الرجاء استخدام هذا في {channels}.'],
  zoneSaved: ['Channel restrictions updated.', 'تم تحديث قيود القنوات.'],
  zoneNoChannel: ['Choose a channel.', 'اختر قناة.'],
  botNoPerm: ['I do not have the permissions needed to do that.', 'لا أملك الصلاحيات اللازمة لتنفيذ ذلك.'],
  guildOnly: ['This command only works in a server.', 'هذا الأمر يعمل داخل السيرفر فقط.'],
  error: ['Something went wrong. Please try again.', 'حدث خطأ ما. حاول مرة أخرى.'],
  notFound: ['Not found.', 'غير موجود.'],
  hierarchy: ['You cannot act on this member (role hierarchy).', 'لا يمكنك التعامل مع هذا العضو (ترتيب الرتب).'],
  botHierarchy: ['I cannot act on this member (my role is not high enough).', 'لا يمكنني التعامل مع هذا العضو (رتبتي أقل).'],
  selfAction: ['You cannot do that to yourself.', 'لا يمكنك فعل ذلك بنفسك.'],
  success: ['Success', 'تم بنجاح'],
  failure: ['Error', 'خطأ'],
  reason: ['Reason', 'السبب'],
  noReason: ['No reason provided', 'لم يتم ذكر سبب'],
  moderator: ['Moderator', 'المشرف'],
  member: ['Member', 'العضو'],
  warned: ['{user} has been warned. Total warnings: {n}.', 'تم تحذير {user}. مجموع التحذيرات: {n}.'],
  warnDm: ['You were warned in {guild}: {reason}', 'تم تحذيرك في {guild}: {reason}'],
  warningsTitle: ['Warnings for {user}', 'تحذيرات {user}'],
  noWarnings: ['No warnings.', 'لا توجد تحذيرات.'],
  warningsCleared: ['Cleared {n} warning(s) for {user}.', 'تم مسح {n} تحذير لـ {user}.'],
  timedOut: ['{user} has been timed out for {dur}.', 'تم إسكات {user} لمدة {dur}.'],
  untimedOut: ['Timeout removed from {user}.', 'تم إلغاء الإسكات عن {user}.'],
  notTimedOut: ['This member is not timed out.', 'هذا العضو غير مُسكَت.'],
  badDuration: ['Invalid duration. Use e.g. 10m, 2h, 1d (max 28d).', 'مدة غير صحيحة. مثال: 10m أو 2h أو 1d (الحد الأقصى 28 يوم).'],
  kicked: ['{user} has been kicked.', 'تم طرد {user}.'],
  banned: ['{user} has been banned.', 'تم حظر {user}.'],
  unbanned: ['{user} has been unbanned.', 'تم فك الحظر عن {user}.'],
  notBanned: ['That user is not banned.', 'هذا المستخدم غير محظور.'],
  spamAction: ['{user} was timed out for spam ({why}).', 'تم إسكات {user} بسبب السبام ({why}).'],
  spamRepeat: ['repeated messages', 'رسائل متكررة'],
  spamMention: ['too many mentions', 'منشنات كثيرة'],
  welcomeDefault: ['Welcome to {server}, {user}! You are member #{count}. Pick your roles in the roles channel.', 'أهلاً بك في {server} يا {user}! أنت العضو رقم {count}. اختر رتبك من قناة الرتب.'],
  goodbye: ['{user} has left the server. We now have {count} members.', 'غادر {user} السيرفر. عدد الأعضاء الآن {count}.'],
  rankSet: ['Your rank is now {rank}.', 'رتبتك الآن {rank}.'],
  rankAssigned: ['Set {user} to {rank}.', 'تم تعيين {user} إلى {rank}.'],
  rankRemoved: ['Removed the rank from {user}.', 'تمت إزالة الرتبة من {user}.'],
  noRank: ['Not set', 'غير محدد'],
  rolesNotSetup: ['Roles are not set up yet. A staff member must run /setup roles.', 'لم يتم إعداد الرتب بعد. على المشرف تشغيل /setup roles.'],
  genderSet: ['Your gender role is now {role}.', 'تم تعيين رتبتك إلى {role}.'],
  roleAdded: ['Added {role} to {user}.', 'تمت إضافة {role} إلى {user}.'],
  roleRemoved: ['Removed {role} from {user}.', 'تمت إزالة {role} من {user}.'],
  roleTooHigh: ['I cannot manage that role (above my highest role).', 'لا يمكنني إدارة هذه الرتبة (أعلى من رتبتي).'],
  levelUp: ['{user} reached level {level}!', 'مبروك {user}! وصلت للمستوى {level}!'],
  level: ['Level', 'المستوى'],
  xp: ['XP', 'الخبرة'],
  rank: ['Brawl Rank', 'رتبة براول'],
  messages: ['Messages', 'الرسائل'],
  joined: ['Joined', 'انضم'],
  created: ['Created', 'أُنشئ'],
  roles: ['Roles', 'الرتب'],
  warningsLabel: ['Warnings', 'التحذيرات'],
  leaderboardXp: ['XP Leaderboard', 'ترتيب الخبرة'],
  leaderboardRank: ['Rank Leaderboard', 'ترتيب الرتب'],
  emptyBoard: ['Nobody here yet.', 'لا أحد هنا بعد.'],
  gwTitle: ['GIVEAWAY', 'سحب'],
  gwPrize: ['Prize', 'الجائزة'],
  gwWinners: ['Winners', 'عدد الفائزين'],
  gwEnds: ['Ends', 'ينتهي'],
  gwHost: ['Hosted by', 'المنظم'],
  gwEntries: ['Entries', 'المشاركون'],
  gwEnter: ['Enter', 'شارك'],
  gwEntered: ['You are entered. Good luck!', 'تم تسجيل مشاركتك. حظاً موفقاً!'],
  gwAlready: ['You already entered this giveaway.', 'لقد شاركت في هذا السحب مسبقاً.'],
  gwClosed: ['This giveaway has ended.', 'انتهى هذا السحب.'],
  gwCreated: ['Giveaway #{id} created in {channel}.', 'تم إنشاء السحب #{id} في {channel}.'],
  gwEnded: ['Giveaway #{id} ended.', 'انتهى السحب #{id}.'],
  gwNotEnded: ['That giveaway has not ended yet. End it first.', 'لم ينتهِ هذا السحب بعد. أنهِه أولاً.'],
  gwNoEntries: ['No valid entries.', 'لا توجد مشاركات صالحة.'],
  gwWinnersLine: ['Winner(s): {w}', 'الفائزون: {w}'],
  gwRerolled: ['New winner(s): {w}', 'الفائزون الجدد: {w}'],
  gwNone: ['No active giveaways.', 'لا توجد سحوبات نشطة.'],
  gwEndedLabel: ['ENDED', 'انتهى'],
  suggestSent: ['Your suggestion was posted.', 'تم نشر اقتراحك.'],
  suggestNoChannel: ['No suggestions channel is configured. Ask staff to run /setup.', 'لم يتم تحديد قناة الاقتراحات. اطلب من المشرف تشغيل /setup.'],
  suggestion: ['Suggestion', 'اقتراح'],
  ticketOpen: ['Open a ticket', 'فتح تذكرة'],
  ticketClose: ['Close ticket', 'إغلاق التذكرة'],
  ticketPanel: ['Need help? Press the button to open a private ticket with the staff.', 'تحتاج مساعدة؟ اضغط الزر لفتح تذكرة خاصة مع الإدارة.'],
  ticketCreated: ['Your ticket: {channel}', 'تذكرتك: {channel}'],
  ticketExists: ['You already have an open ticket: {channel}', 'لديك تذكرة مفتوحة بالفعل: {channel}'],
  ticketWelcome: ['{user} thanks for opening a ticket. Staff will be with you shortly.\nTopic: {topic}', '{user} شكراً لفتح التذكرة. سيرد عليك المشرفون قريباً.\nالموضوع: {topic}'],
  ticketNotHere: ['This is not a ticket channel.', 'هذه ليست قناة تذكرة.'],
  ticketClosing: ['Closing ticket in 5 seconds...', 'سيتم إغلاق التذكرة بعد 5 ثوانٍ...'],
  faqTitle: ['Frequently Asked Questions', 'الأسئلة الشائعة'],
  faqEmpty: ['No FAQ entries yet.', 'لا توجد أسئلة شائعة بعد.'],
  faqAdded: ['FAQ #{id} added.', 'تمت إضافة السؤال #{id}.'],
  faqRemoved: ['FAQ #{id} removed.', 'تم حذف السؤال #{id}.'],
  members: ['Members', 'الأعضاء'],
  bots: ['Bots', 'البوتات'],
  channels: ['Channels', 'القنوات'],
  owner: ['Owner', 'المالك'],
  boosts: ['Boosts', 'البوستات'],
  joinsToday: ['Joined today', 'انضموا اليوم'],
  leavesToday: ['Left today', 'غادروا اليوم'],
  settingsSaved: ['Settings saved.', 'تم حفظ الإعدادات.'],
  setupDone: ['Setup complete.', 'اكتمل الإعداد.'],
  genderPanel: ['Choose your gender role.', 'اختر رتبة الجنس.'],
  rankPanel: ['Choose your current Brawl Stars rank. You can change it any time.', 'اختر رتبتك الحالية في براول ستارز. يمكنك تغييرها في أي وقت.'],
  male: ['Male', 'ذكر'],
  female: ['Female', 'أنثى'],
  pick: ['Select...', 'اختر...'],
  levelRoleSet: ['Members reaching level {level} will get {role}.', 'الأعضاء الذين يصلون للمستوى {level} سيحصلون على {role}.'],
  levelRoleRemoved: ['Removed level reward for level {level}.', 'تمت إزالة مكافأة المستوى {level}.'],
  langSet: ['Language set to English.', 'تم ضبط اللغة إلى العربية.'],
  ticketUserAdded: ['Added {user} to this ticket.', 'تمت إضافة {user} إلى هذه التذكرة.'],
  ticketUserRemoved: ['Removed {user} from this ticket.', 'تمت إزالة {user} من هذه التذكرة.'],
  noPermStaff: ['This requires a staff role.', 'هذا الأمر يتطلب رتبة إدارية.'],
  pageEmpty: ['Nothing to show.', 'لا يوجد ما يُعرض.'],
};

/** Language for messages posted to everyone in a channel: the server setting, bilingual when 'auto'. */
export function publicLang(settings) {
  const l = settings?.lang || 'auto';
  return l === 'auto' ? 'both' : l;
}

/** Resolve the response language: guild setting, or the user's Discord locale when 'auto'. */
export function resolveLang(settings, locale) {
  const l = settings?.lang || 'auto';
  if (l === 'auto') return locale && locale.startsWith('ar') ? 'ar' : 'en';
  return l;
}

export function t(lang, key, vars = {}) {
  const pair = S[key];
  if (!pair) return key;
  const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
  // U+200F (right-to-left mark) at the start of each Arabic line keeps punctuation and mixed text correctly ordered
  const rtl = (s) => s.split('\n').map((l) => `\u200F${l}`).join('\n');
  if (lang === 'both') return `${fill(pair[0])}\n${rtl(fill(pair[1]))}`;
  return lang === 'ar' ? rtl(fill(pair[1])) : fill(pair[0]);
}

/** Localization helper for slash command names/descriptions. */
export const loc = (ar) => ({ ar });
