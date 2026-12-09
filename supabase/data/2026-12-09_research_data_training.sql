-- =============================================================================
-- Training: "Research data and computing" (Computing & Data)
--
-- Built from quiz-questions.json: 10 multiple-choice questions about the intro
-- video, one correct answer each, with the answers and explanations from that file.
-- Pass mark 100% (all 10 correct answers); people can retry as often as they need.
--
-- Run it AFTER migration 12 (Supabase dashboard → SQL Editor → paste → Run).
-- Running it twice does nothing.
--
-- Part 1 plays the Computing & Data intro video. Upload that video on the
-- Computing & Data page (admins see an "Upload intro video" button); it is stored
-- privately at training-media/sections/computing/intro-video.
-- The training is created UNPUBLISHED: upload the video, check the training via
-- Trainings → Manage trainings, then tick "Published".
-- =============================================================================
do $seed$
declare
  v_module uuid;
  v_intro  uuid;
  v_quiz   uuid;
  v_q      uuid;
begin
  if exists (select 1 from public.training_modules where title = 'Research data and computing') then
    raise notice 'Training "Research data and computing" already exists, skipping.';
    return;
  end if;

  insert into public.training_modules (section, title, description, is_published, pass_score, valid_months, sort_order)
  values (
    'computing',
    'Research data and computing',
    'For everyone who works with research data or uses the research cluster. Start by watching the 3-minute intro video, then answer 10 questions about it (all 10 correct answers needed to pass; you can retry as often as you need).',
    false, 100, null, 0)
  returning id into v_module;

  -- Part 1: the intro video --------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, video_url, content)
  values (v_module, 'Start here: intro video', 1, 'media:sections/computing/intro-video', $md$
Welcome! This short training introduces how we work with research data and with the research computing environment.

**We recommend that you watch the intro video below (about 3 minutes) before you continue.** The quiz in the next part is about this video.

The video covers:

- who owns the data and results you produce, and what you are responsible for yourself
- what to do with patient data, and what to do when something goes wrong
- how to connect to the research cluster, and how to work on a server you share with others
- where to store your data, and what OneDrive and Teams are for
- the tutorials you need to follow

When you have watched the video, confirm below to go on to the quiz.
$md$)
  returning id into v_intro;

  -- Part 2: the quiz ---------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Quiz', 2, $md$
10 questions about the intro video. Each question has one correct answer. You need all 10 correct answers to pass. You can try as many times as you need: after each attempt the questions you got wrong are marked, so you can watch the video again and retry.

Not sure about an answer? [Watch the intro video again]($md$ || '/training/' || v_module || '/' || v_intro || $md$).
$md$)
  returning id into v_quiz;

  -- Question 1
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'Who owns the data and intellectual property generated during your research here?', 'single', 1,
    jsonb_build_array(
      'You, because you generated them',
      'The institution',
      'Your supervisor',
      'Whoever publishes first'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[1]', 'Data and IP generated here belong to the institution, not to an individual person.');

  -- Question 2
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'Which of these is your own responsibility?', 'single', 2,
    jsonb_build_array(
      'Deciding who is allowed to own the data that you generate',
      'Making your own backup copies of everything on the cluster',
      'Processing data legally and responsibly, and keeping things organised and documented',
      'Nothing yet: your supervisor is responsible for all you do'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[2]', 'Each individual is responsible for processing data in a legal and responsible way, and for keeping things organised and documented.');

  -- Question 3
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'You receive a dataset and notice it was not anonymised. What do you do?', 'single', 3,
    jsonb_build_array(
      'Stop processing it and contact your supervisor as soon as possible',
      'Remove the names yourself and then carry on with your work',
      'Finish the analysis first and mention it at your next meeting',
      'Delete the files quietly so that nobody else can see them'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[0]', 'Mistakes can happen. If data was not anonymised, do not process it any further and contact your supervisor as soon as possible.');

  -- Question 4
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'Can you keep patient data on your personal laptop?', 'single', 4,
    jsonb_build_array(
      'Yes. The data you receive is anonymised, so it can be stored on any laptop you use',
      'Yes, as long as the laptop has a strong password and you delete the data afterwards',
      'No. There are no exceptions of any kind, not even for a laptop from the institution',
      'No. Only a laptop from the institution can get an exception, after an individual request and compliance with IT'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[3]', 'Patient data cannot be kept on a personal laptop. An exception can be made for a laptop from the institution, after an individual request and compliance with IT. The simplest option is to work on the research cluster.');

  -- Question 5
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'A data leak happens because you handled data improperly. Who can be held accountable?', 'single', 5,
    jsonb_build_array(
      'Only the institution, never a student',
      'You can: you are legally liable',
      'Only your supervisor, who gave you the data',
      'Nobody, if it happened by accident'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[1]', 'You are legally liable and can be held accountable for data leaks and improper use of data. It is always good to discuss things with your supervisor.');

  -- Question 6
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'You are a master or bachelor student using your own computer. How do you reach the cluster?', 'single', 6,
    jsonb_build_array(
      'Use Remote Desktop directly, as with a laptop from the institution',
      'Copy the data to your computer first and work on it locally',
      'Connect to eduroam and use Citrix, following its instructions',
      'You cannot: only laptops from the institution can connect'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[2]', 'A laptop from the institution connects directly via Remote Desktop on the internal network. A private computer connects to eduroam and uses Citrix, which has its own instructions. Either way, you work on a remote Windows server.');

  -- Question 7
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'The remote server is shared with multiple users. What should you never do?', 'single', 7,
    jsonb_build_array(
      'Close programs you are not using',
      'Save your work regularly',
      'Watch the resources you are using',
      'Reboot the machine or turn it off'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[3]', 'Other people are working on the same machine, so do not reboot it or turn it off. Do be mindful of resources, close programs you are not using, and keep saving your work in case the machine crashes.');

  -- Question 8
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'Where do you store your data?', 'single', 8,
    jsonb_build_array(
      'In the folder assigned to you on the NAS',
      'On the Desktop of the remote server',
      'In My Documents on the remote server',
      'In the Downloads folder, sorted by date'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[0]', 'Data should not be stored on the server itself: not on the Desktop, in My Documents or in Downloads. You are assigned a folder on the NAS, which has a backup. Always keep the server tidy.');

  -- Question 9
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'What is OneDrive useful for?', 'single', 9,
    jsonb_build_array(
      'Keeping a personal copy of all patient data, so you can work without the cluster',
      'Replacing your NAS folder as the main place where your research data is stored',
      'Syncing data between the server and your computer, if that data is allowed to be with you',
      'Storing the documents that are shared within the group, in place of Teams'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[2]', 'OneDrive is useful to sync data between the server and your own computer, but only data that is allowed to be with you. Documents shared within the group are stored in Teams.');

  -- Question 10
  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_quiz, 'Which statement about the tutorials is true?', 'single', 10,
    jsonb_build_array(
      'They are all optional, and only meant for when you get stuck',
      'Some are mandatory and listed in your training list; others depend on what you need',
      'They are all mandatory, whatever your own project needs',
      'The intro video covers everything, so you can skip them'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[1]', 'The video only covers the main principles. Some tutorials are mandatory and are listed in your training list; others depend on what you need. It is very important that you watch them.');

  raise notice 'Created training "Research data and computing" (unpublished) with 10 questions.';
end
$seed$;
