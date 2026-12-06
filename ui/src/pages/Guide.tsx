import type { ReactNode } from "react"

import { PageHeader } from "@/components/shared"
import { go } from "@/lib/studio"

/** A link to another page of the studio, inside the guide's text. */
function To({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <a
      href={"#" + hash}
      onClick={(event) => {
        event.preventDefault()
        go(hash)
      }}
      className="font-medium text-primary-soft underline underline-offset-2"
    >
      {children}
    </a>
  )
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">{children}</code>
}

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "start",
    title: "Starting the studio",
    body: (
      <>
        <p>
          Double-click <Code>Start Knobly Studio.cmd</Code> in <Code>D:\VideoPipeline</Code>. A black window opens and your browser shows the studio at{" "}
          <Code>http://127.0.0.1:8765</Code>. Keep the black window open while you work; closing it stops the studio. Nothing is lost when you close it.
        </p>
        <p>The studio runs only on this computer. The switch at the top right changes between the light and dark look, and Ctrl+K jumps to the search box.</p>
        <p>
          Home, Make a video, New video, Storyboard, Scene Studio, Voice Studio and Video Editor each have a <b>How it works</b> button at the top. It
          opens that page's steps to read, beside a short demo to watch with a voice-over and captions. Press a step to jump the video to that part.
        </p>
      </>
    ),
  },
  {
    id: "first",
    title: "Making your first video",
    body: (
      <>
        <ol>
          <li>
            Press <To hash="new">New video</To>. (<b>How it works</b> at the top of that page shows its steps to read, beside a one-minute demo to
            watch, with a voice-over.) Say what the video is about, choose its length, language and shapes, and press <b>Write the script</b>.
            The studio writes it in a minute or two. It is free. That is all that is needed. To steer it further, open{" "}
            <b>More choices</b>: title and brand kit, who it is for, what it should achieve, the visual style, how the story is told, captions, the key
            points, the voice and the music. When you open it, the studio fills in suggested answers in about 10 seconds; change any you disagree with, and your
            own answers are never replaced. <b>Suggest again</b> asks afresh. Anything left on "Let the studio decide" is decided when the script is written.
            Under <b>Voice and music</b>, <b>Accent</b> chooses between the free built-in voice (American or British in English) and an Indian
            voice from Sarvam AI. Choosing Indian shows <b>Voice language</b>, where you pick English, Hindi or another Indian language; without it the video is in English. The Indian voice is paid (about ₹1 to ₹3 a minute), needs the Sarvam key, and sets a
            ₹20 spending limit on that video; the exact speaker can be changed in Voice Studio.
          </li>
          <li>
            <b>Brand kit:</b> open <To hash="brands/new">New brand kit</To>, type the website's address and press <b>Read the website</b>, or press{" "}
            <b>Use a screenshot</b> and choose a picture of the site. In about half a minute the name, logo, colours, end card and brand guidelines are
            filled in. Check them, change what you like, and save. On New video, open <b>More choices</b> and choose the kit under <b>Brand kit</b>: the video then uses its logo and
            colours, and the studio follows its guidelines when writing the script.
          </li>
          <li>
            <b>Scene length:</b> each scene lasts as long as its own content needs: a headline or a single fact takes a few seconds, a list or a figure
            takes longer. Choose the length of the whole video (20 seconds to 3 minutes); the studio picks how many scenes it needs. A one-minute video has
            about three to fifteen scenes.
          </li>
          <li>
            When the script is right, press <b>Approve the script</b> at the bottom of the Script step. That locks every scene so nothing changes by
            accident; <b>Unlock the script</b> lets you edit again.
          </li>
          <li>
            <b>Style:</b> after the script is approved, the Style step makes a <b>style catalogue</b>: a PDF of every style the studio can make (Clean and simple,
            Magazine article, Charts and numbers, Movie opening), each with pictures of your own opening scenes drawn in it, in your colours, and what it suits. It takes about half a
            minute and costs nothing. Read it in the page or press <b>Open the PDF</b> or <b>Download</b> to share it, then press <b>Choose</b> on the style you want.
          </li>
          <li>
            <b>Mockup:</b> the Mockup step then makes a PDF of the whole video in that style: one frame per scene as it will look, with its narration, the words
            on screen, how it moves and its sound. Press <b>Approve</b> if it is right. If not, write what to change (words, scenes, order, emphasis, style or
            colours) and press <b>Send</b>: the writer changes the script and the next version is made, with your comments listed at the end. Nothing is
            animated, recorded or built until a mockup is approved, and if you change the script, style or colours afterwards the mockup has to be made and
            approved again. Videos animated before this step existed carry on as before.
          </li>
          <li>
            <b>Source material:</b> at the top of the same page you can add what the script should be based on. Press <b>Add files</b> for PDF, Word, PowerPoint, Excel
            or text files, or paste a link and press <b>Add link</b>: a YouTube video (its captions are read), a Google Docs, Slides, Sheets or Drive file, or
            any web page. Add as many as you like. A Google file shared as "Anyone with the link" is read straight away. A private one is read through the studio's Google Drive
            connection, which takes a minute or two; if that is not connected, download the file and add it. With sources
            added, <b>What is the video about?</b> is written for you as a full professional brief (subject, audience, the problem, what to show, proof, tone
            and call to action), using only facts from the material. It takes about 30 seconds. Change anything in it: the script follows what the
            box says. To have the studio change it for you, type what should be different under
            the box (for example "make it for shop owners") and press <b>Rewrite</b>. If you had already typed your own description it is
            left alone until you ask for a rewrite.
          </li>
          <li>
            You land on <To hash="make">Make a video</To>, a short row of steps: <b>Script</b>, <b>Voice</b>, <b>Build</b>, <b>Share</b>. A tick shows what is
            done; the orange number is where you are. Work left to right with <b>Next</b>. For a quick reminder, press <b>How it works</b> at the top
            of the page: it shows the steps to read on the left and a one-minute demo to watch on the right, with a voice-over and captions. Press a
            step to jump the video to that part.
          </li>
          <li>
            <b>Script:</b> every scene shows its name, about how many seconds it lasts, what is said, and what appears on screen (a headline, a list of
            points, or a big number). Edit the words in the box; press <b>Change</b> to alter what is on screen, or to have the studio design it again. Press{" "}
            <b>Details</b> for the rest of a scene's script: the scene instructions the animation follows, its purpose, dialogue, camera angle, shot type,
            composition, camera movement, the prompt for AI footage, the lower third, the sound design and the transition.
          </li>
          <li>
            Above the scenes, <b>The plan for the whole video</b> opens the rest of the script: project overview, creative direction, audience and messaging,
            story, visual style, audio, voiceover, characters and assets, editing instructions and the final quality checklist. Click a row to read or edit it.{" "}
            <b>Download the full script</b> gives the whole script as one document. The studio follows the script's words, on-screen text, colours and scene
            changes. Its music direction picks one of the studio's own music styles, its scene notes on sound become sound effects (an alert, a whoosh,
            a chime), and its camera notes are followed by the animation, by Google Flow and Veo footage, and by the slow move on your own photos.
          </li>
          <li>
            <b>Scenes:</b> this is where the video gets its pictures. Press <b>Animate this scene</b> and the studio writes that scene's animation: the
            real thing the narration talks about, moving on screen (an app in a phone, a chart drawing itself, a total counting up). It takes a few
            minutes a scene. Watch the clip; use <b>Wide</b> and <b>Tall</b> to see both shapes. To correct it, press <b>Ask for a change</b>, say what to
            change in your own words, and only that scene is redone. When it is right, press <b>Approve as final</b>. <b>Animate all remaining</b> is the
            quickest way to a first version: the studio writes every remaining scene in one sitting. It asks first, and says about how long. If one scene
            cannot be finished, the others are kept and the box names the scene to try again. Then correct the scenes that need it, one at a time.
          </li>
          <li>
            <b>Brand:</b> a <To hash="brands">brand kit</To> is used by itself only when the video is about that brand: when its name (for example
            "Knobly") appears in the title, in what the video is about, or in the source material. Then the kit's logo, colours and end card are
            used, and New video says so, with <b>Change</b> to pick another or none. A video about anything else gets no brand kit unless you
            choose one under More choices. With no brand kit and no colours given, the video gets a light, soft
            background: the studio picks the one of eight pale palettes (white, cream, blush, soft yellow, pale blue, warm grey, stone, pink) that suits
            the subject, each with its own accent and dark text. A video is never given a dark background unless you name dark colours yourself or
            your brand kit has them. Captions follow: a pale box with dark text on a light video, a dark box with white text on a dark one.
          </li>
          <li>
            <b>The style:</b> the Scenes step shows the style you chose on the Style step, with a <b>Change style</b> link. The style applies to every
            animated scene. Scenes already animated keep the style they were made in until you press <b>Redo</b> on a scene, or <b>Redo scenes in this
            style</b> for all that are not final.
          </li>
          <li>
            <b>Make the whole video:</b> once the mockup is approved, <b>Make the whole video</b> on the Mockup step does the rest in one go. The studio animates every
            scene that has no animation yet, records the voice and builds the video. First a box shows how many scenes and about how long it will take:
            press <b>Start</b> only when you are ready. While it runs the progress box shows how many scenes are ready and how many minutes it has taken. Press{" "}
            <b>Stop</b> in the progress box at any time. Afterwards you can still ask for a change to any scene, redo it, and approve each one
            as final before publishing.
          </li>
          <li>
            <b>Quick video:</b> tick it on New video before <b>Write the script</b>. Once the script is written the studio approves the script, chooses the
            style that suits it, makes the mockup and approves it, animates every scene and builds the video, in one job you can Stop. Every step can still be
            changed afterwards. A scene that cannot be finished is kept and named; press <b>Animate</b> on it to try again.
          </li>
          <li>
            <b>Detailed scenes:</b> the script says three things about every scene besides its spoken words, and shows them under the scene on the
            Script step. <b>Content</b>: the facts, figures and steps from your description and source material that belong to that scene, in full.{" "}
            <b>Animation</b>: what is drawn and how it moves, in the order it happens. <b>Continuity</b>: what the scene takes over from the one
            before and leaves for the next. Press <b>Details</b> to edit them; the animator reads all three.
          </li>
          <li>
            <b>Craft:</b> beyond how a scene is drawn, the studio follows four rules of film-making by itself. The first scene is the hook: a first
            sentence of at most ten words, with its strongest picture on screen inside two seconds. Scenes are not all the same length: the hook
            and the ending are short, the scene that carries the proof is the longest. No two scenes in a row are drawn the same way. And every
            video has music unless you choose "No music", with a sound effect on the moment inside a scene that deserves one. Every scene is also measured before you see it: a frame that is nearly empty, or a second and a half in which nothing moves, is sent back to be put right.
          </li>
          <li>
            <b>Techniques:</b> the studio decides by itself how each scene is best drawn, from what its script says. A scene with figures gets a
            chart worked out from those figures; places around the world get a map or a turning globe in real 3D; an offer, a date or a price is
            set in very large type; a thing that changes becomes one shape turning into the next; calm or flowing subjects get soft, living
            movement; a classroom-style video is drawn by hand; what a thing is made of is shown as layers lifting apart; steps in order become one line through its stations; a pattern across hours, days or years becomes a grid from pale to strong or bars that pass one another; a subject about craft or warmth gets a softly lit, grained surface; a few lines of code are typed on screen with the line that matters marked; a question and its answer arrive as messages; a person who is quoted gets their words set large with their name as a caption; and a range of products travels past as a gallery, one in front at a time. Under each scene you see which techniques were chosen. To change the choice,
            open <code>film/DIRECTION.md</code> in the video's folder, edit the line for that scene under <b>Techniques</b> and press{" "}
            <b>Redo</b>.
          </li>
          <li>
            <b>How scenes are made:</b> each scene is written as two or three shots with a slow camera, its words arrive as the narrator says them
            (once the voice has been recorded and the video built once), and a second pass reviews the pictures as a design director would and asks
            for changes before you see the scene. That is why a scene takes about five minutes.
          </li>
          <li>
            <b>One film, not separate scenes:</b> before the first scene of a video is animated, the studio writes a one-page direction for the
            whole film (about half a minute, once): the single visual idea, one shape that stays on screen and turns into the next thing in every
            scene, a camera rule, how things arrive, and a list of things the film never does. Every scene follows it, so shots hand over to each
            other instead of swapping, and with one of the studio's own music styles the moves land on the beat after the video has been built
            once. Scenes animated before this was added keep what they have until you press <b>Redo</b>. The page is kept in the video's folder as{" "}
            <b>film/DIRECTION.md</b>; you can edit it in Notepad, or delete it to have it written again.
          </li>
          <li>
            <b>Background pictures:</b> under a scene, <b>Add a picture</b> puts a photograph behind its animation, filling the frame. Use a real
            photograph or one made in Google Flow or any image tool; then press <b>Redo</b> so the scene is composed around it. A scene with a good
            photograph behind it looks filmed rather than drawn.
          </li>
          <li>
            <b>Your logo:</b> a logo saved on a white rectangle is cleaned automatically: the white goes, and on a dark video its black parts turn
            white. A logo that already has a see-through background is used exactly as it is. Upload the largest version you have; a small one looks soft.
          </li>
          <li>
            <b>Your own script:</b> if the script was written somewhere else, open <b>New video</b> and choose <b>Use your own script</b> at the bottom.
            Paste it or choose a Word, PDF, PowerPoint or text file. The words are kept exactly as written and split into scenes; a script laid out as
            "Scene 1 / Narration: / Visual:" is read as it is, anything else is sorted into scenes by the studio.
          </li>
          <li>
            <b>Your own clips:</b> on the Scenes step, every scene that is not final has <b>Use my own clip</b>. Choose a video (MP4, MOV, WebM, MKV) or
            a picture made in any other tool and it becomes that scene's picture. Choose several files at once and they fill that scene and the ones
            after it, in file-name order (name them 01, 02, 03…). The clip's own sound is not used; the narration is the sound. <b>Replace it</b> swaps
            the clip and <b>Remove my clip</b> brings the scene's animation back. Approve it as final like any other scene.
          </li>
          <li>
            <b>Scene pictures on another computer:</b> a studio newly set up on another computer has the scenes but not their small clips. The
            film strip shows each scene's picture at once and the studio draws the clips again by itself, one scene at a time, about a minute
            each. A scene whose clip is not ready says <b>being drawn</b>; if one cannot be drawn, its frame says why.
          </li>
          <li>
            <b>Animation, Google Flow or Google Veo:</b> at the top of the Scenes step, <b>Make this video's scenes with</b> is one choice for the
            whole video. The studio draws animation (app screens, charts, numbers). Google Flow and Google Veo make footage (people, places,
            real-world shots) through Google Flow, in Flow's own Chrome window where you are signed in to Google, and use your Flow credits. For those, each
            scene shows <b>What the footage shows</b>; change the words and press <b>Make it again</b> to correct a clip. Leave Flow's Chrome window open
            while a clip is being made. Veo clips are always 8 seconds; a longer scene holds its last moment.
          </li>
          <li>
            <b>Approve each scene as final</b> once you are happy with it. You can build at any time to see the whole thing; a scene that is not animated
            shows its plain text layout.
          </li>
          <li>
            <b>Voice:</b> press the button to record the lines, then <b>Play them all</b> to hear the narration through. To change what a line says, press <b>Edit</b> beside it and type; the changed line is then recorded again. English and Hindi videos use the studio's
            built-in voice, which is free.
          </li>
          <li>
            <b>Logo and thumbnail:</b> on the Build step, upload your <b>brand logo</b> (shown in the corner of every scene and on the end card) and your
            own <b>thumbnail image</b>. Without your own thumbnail the studio draws five samples to choose from. Tick the box to show the thumbnail for a
            moment at the start of the video.
          </li>
          <li>
            <b>Build:</b> press play on the <b>quick preview</b> to judge the pacing straight away, then <b>Build the video</b>.
          </li>
          <li>
            <b>Share:</b> watch the finished files, download them, post them to social media or send a phone review link.
          </li>
        </ol>
        <p>
          You never have to press Save: changes save themselves a moment after you make them, and the line under the page title says so. <b>Undo</b> and{" "}
          <b>Redo</b> at the top right step back and forward. Home lists each video with the next thing it is waiting for; click it to go straight there.
        </p>
        <p>
          Videos made this way are built from designed, animated scenes that the studio draws itself, in your brand colours. Filmed footage, your own images and
          video, AI-generated pictures (Google Flow) and scenes written in NotebookLM can all be added later from a video's <b>All settings</b>; the sections
          below describe them.
        </p>
        <p>
          The pages under <b>Fine-tune</b> in the menu (Storyboard, Scene Studio, Voice Studio, Video Editor) and the video's own page, opened from{" "}
          <To hash="projects">Videos</To>, hold every other setting: formats, captions, logo, music, end card, thumbnails. To fill in a video entirely by hand,
          choose <b>Start with an empty form</b> at the bottom of the New video page.
        </p>
      </>
    ),
  },
  {
    id: "free",
    title: "Free test options and real ones",
    body: (
      <>
        <p>
          A new video starts with the free test options: the voice is a tone and AI clips are colour cards. Use them to check the script, timing, captions and layout
          without spending anything. Your own files and designed scenes are always free and always real.
        </p>
        <p>
          For real AI pictures choose <b>Google Flow</b> on the Scenes tab: it is free and needs no key (see the Google Flow section). For a real voice choose{" "}
          <b>Sarvam AI</b> on the Voiceover tab; <b>fal.ai video</b> is a paid alternative for clips. Those two each need a key in the keys
          file. <To hash="settings">Settings</To> shows which keys are found and the exact line to add. Restart the studio after adding a key.
        </p>
      </>
    ),
  },
  {
    id: "money",
    title: "What costs money, and how you stay in control",
    body: (
      <ul>
        <li>Each video has a spending limit in rupees (voice) and US dollars (AI video). A build stops rather than go over it.</li>
        <li>Before any paid AI video is made, the studio shows the estimated cost and waits for you to press Approve.</li>
        <li>
          Everything made is kept. A rebuild reuses every voice line and clip whose text has not changed, so you pay for a scene again only when you change it or ask
          for another attempt.
        </li>
        <li>Moving, adding or removing scenes never makes the other scenes' clips again.</li>
      </ul>
    ),
  },
  {
    id: "storyboard",
    title: "Storyboard",
    body: (
      <>
        <p>
          <To hash="storyboard">Storyboard</To> is for planning a video scene by scene. Choose a video, then:
        </p>
        <ul>
          <li>
            <b>Left:</b> the scenes in playing order. Drag one to move it, or select it and use the arrows. Add scene puts a new one at the end.
          </li>
          <li>
            <b>Middle:</b> the selected scene's picture and direction (camera angle, movement, lighting, environment, people). For an AI clip, whatever you fill in is
            added to the description sent to the video model, so changing it makes a new clip.
          </li>
          <li>
            <b>Right:</b> the narration, a shortest length for the scene, and production notes that are only for you.
          </li>
          <li>
            <b>Approve and lock</b> marks a scene as agreed and stops it being edited by mistake. Unlock it to change it. Duplicate copies the scene; Delete removes it.
          </li>
        </ul>
        <p>Nothing changes until you press Save.</p>
      </>
    ),
  },
  {
    id: "scene-studio",
    title: "Scene Studio",
    body: (
      <>
        <p>
          <To hash="scene-studio">Scene Studio</To> is for making and choosing the AI clip of one scene at a time.
        </p>
        <ul>
          <li>
            Edit the description on the right and press <b>Generate clip</b>. With a paid model you approve the cost first.
          </li>
          <li>
            Not happy with it? <b>Generate another attempt</b> makes a new clip from the same description. Every attempt is kept under Attempts.
          </li>
          <li>
            Click an attempt to play it. <b>Compare with the one in use</b> shows the two side by side. <b>Use this attempt</b> switches the video to it at no cost.
          </li>
          <li>Attempts marked Earlier were made from a previous description. They can be played, and their description is shown so you can reuse the words.</li>
          <li>An amber dot in the scene list means that scene still needs a clip.</li>
        </ul>
        <p>
          Scene Studio only makes clips. Afterwards open the video and press <b>Save and build video</b> to put the new clips into every format.
        </p>
      </>
    ),
  },
  {
    id: "notebooklm",
    title: "Scenes from Google NotebookLM",
    body: (
      <>
        <p>
          NotebookLM cannot be reached by another program, so its scenes come in by copy and paste. It takes a minute and nothing is retyped.
        </p>
        <ol>
          <li>
            On the video's <b>Scenes</b> tab press <b>Import scenes from NotebookLM</b>, then <b>Copy the request</b>.
          </li>
          <li>In NotebookLM, open the notebook that holds your sources, paste the request into the chat and send it. Adjust the length or number of scenes in the request if you like.</li>
          <li>
            Copy NotebookLM's answer, paste it into the box in the studio and press <b>Read the scenes</b>.
          </li>
          <li>
            Check the list and press <b>Use these scenes</b>. Each scene gets its narration and its visual description; any characters NotebookLM listed are added
            to the video's characters.
          </li>
        </ol>
        <p>
          Scenes you already have in another layout, or in a document, can be pasted the same way. The studio then sorts them
          into scenes; the narration is kept word for word.
        </p>
      </>
    ),
  },
  {
    id: "flow",
    title: "Scene pictures with Google Flow",
    body: (
      <>
        <p>
          Google Flow makes scene pictures for free, in your own Chrome window, in two steps with your approval in between: first a still image for the scene,
          then that image turned into the scene's video clip.
        </p>
        <ol>
          <li>
            On the video's <b>Scenes</b> tab, under AI video, choose <b>Google Flow (image first, then video)</b> and save.
          </li>
          <li>
            Open <To hash="scene-studio">Scene Studio</To> for the video. Press <b>Make images for all scenes</b> at the top, or <b>Make an image</b> for one scene.
            Each image is made from the scene's description and its Storyboard direction.
          </li>
          <li>
            Look at each scene's image. If it is not right, change the description and press <b>Make another image</b>; every image is kept so you can go back.
            When you are happy press <b>Approve this image</b>.
          </li>
          <li>
            Press <b>Turn the approved image into a clip</b>. Flow animates the image for as long as the scene's narration lasts (3 to 15 seconds). Scenes with an
            approved image and no clip yet are done in the same run.
          </li>
          <li>
            Open the video and press <b>Save and build video</b>. A build stops and tells you if a scene still has no approved image.
          </li>
        </ol>
        <ul>
          <li>
            <b>Leave Flow's window open.</b> Flow has no behind-the-scenes connection; the studio works the real flow.google.com page in a Chrome window of
            its own, separate from your everyday Chrome. Sign in to Google in that window once (in the Flow tool's folder, run <code>npm run login</code>), open
            or create a Flow project there, and leave the window open while images and clips are made. The studio opens the window by itself when it is closed.
          </li>
          <li>
            <b>Credits.</b> Clips use your Google account's Flow credits; images use none. Flow makes one thing at a time. A clip that would cost more than the
            limit in the studio's settings is not made, and when the credits run out the studio says so.
          </li>
          <li>
            <b>Use it without animating</b> skips the video step: the approved image itself is shown with a slow zoom. It is instant and uses no Flow
            credits.
          </li>
          <li>Flow puts a small Gemini mark in the corner of its images and clips. The studio leaves it as it is.</li>
          <li>
            <b>Characters.</b> For people who appear in more than one scene, add them under Characters in Scene Studio (a name and how they look) and press{" "}
            <b>Make in Google Flow</b>. Then tick who appears in each scene before making its image, so the face and outfit stay the same. Flow keeps characters
            inside the Flow project that is open: make this video's characters, images and clips with the same Flow project open, and keep the Flow window
            maximised while a character is being made.
          </li>
          <li>
            <b>Your own Flow work.</b> An image you made yourself in Flow can be the scene's image: press <b>Use my own image</b> in step 1, and it is approved
            and ready to be turned into a clip. A video you made yourself goes in through the Storyboard: choose <b>Use my own image or video</b> for the scene.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "video-editor",
    title: "Video Editor",
    body: (
      <>
        <p>
          <To hash="video-editor">Video Editor</To> shows a video on a timeline, with the last build playing above it. Tracks: V1 the scenes, V2 the opening
          thumbnail, logo and end card, A1 the voice, A2 the music, T1 the captions.
        </p>
        <ul>
          <li>Click anything to see it under Properties. Clicking a scene or a caption also jumps the player there.</li>
          <li>
            <b>Reorder:</b> drag a scene sideways onto another, or use Earlier and Later.
          </li>
          <li>
            <b>Hold a scene longer:</b> drag its right edge, or type a minimum length. A scene cannot be shorter than its narration.
          </li>
          <li>Select the music to set its level, the end card or opening thumbnail to set how long it stays, a caption to choose which formats have captions drawn on.</li>
          <li>
            <b>Undo and Redo</b> (Ctrl+Z, Ctrl+Y) step back and forward through your changes.
          </li>
          <li>
            The player shows the last build. After changing the timeline press <b>Save and build</b> to see the result.
          </li>
        </ul>
        <p>Trimming inside a clip, cropping, transitions and separate sound effects are not available: the studio fits each picture to its narration itself.</p>
      </>
    ),
  },
  {
    id: "voice-studio",
    title: "Voice Studio",
    body: (
      <>
        <p>
          <To hash="voice-studio">Voice Studio</To> is for the narration: choosing the voice, fixing how words are said, and listening to each line.
        </p>
        <ul>
          <li>
            <b>Left:</b> the script, one line per scene. Click a line to edit it. Words that have a pronunciation are underlined.
          </li>
          <li>
            <b>Middle:</b> the voice. With Sarvam AI you choose the model, a speaker for the video's language, the speed and the expressiveness. Below it is the
            pronunciation dictionary: words for this video, and words for every video (brand names and the like).
          </li>
          <li>
            <b>Right:</b> the selected line. Press play to hear it and see its waveform, download it as a WAV, or press <b>Record it again</b> to try again.
            Only that line is recorded; every attempt is kept. Under <b>Attempts</b>, press play on each recording and <b>Use this</b> on the one you want
            in the video; the one marked <b>In the video</b> is the one the build uses. An attempt recorded with other words can be used too: the voice then
            says exactly those words, shown under <b>Say it exactly like this</b>, while captions keep the narration. Only an attempt recorded in a different
            voice cannot be switched to.
          </li>
          <li>
            <b>Record what is missing</b> at the top records every line that has no recording for its current words and voice.
          </li>
          <li>
            If a word still sounds wrong, <b>Say it exactly like this</b> gives the voice different words for that line while captions keep the narration.
          </li>
        </ul>
        <p>
          Changing the voice, speaker, speed or expressiveness means all lines are recorded again. Voice Studio only records; press <b>Save and build video</b> on
          the video afterwards to put the voice into every format.
        </p>
      </>
    ),
  },
  {
    id: "languages",
    title: "Languages and pronunciation",
    body: (
      <ul>
        <li>
          A video has one language. To get the same video in another language, open its <b>Brief</b> tab and use <b>Make another language version</b>. The studio
          makes a new video with the narration translated and the same pictures and branding; choose its voice and build it.
        </li>
        <li>
          If the voice says a word wrongly, add it to <b>Pronunciation</b> on the Voiceover tab: the written form (GST) and how to say it (gee ess tee). Captions keep the
          written form.
        </li>
      </ul>
    ),
  },
  {
    id: "brand",
    title: "Brand kits, captions, music and end card",
    body: (
      <ul>
        <li>
          A <To hash="brands">brand kit</To> stores a product's logo, colours and end card once. Pick it on a video's Captions &amp; branding tab; fill a field on the
          video only to override the kit.
        </li>
        <li>Captions can be drawn on the picture for the formats you tick, either a whole line at a time or with each word highlighted as it is spoken.</li>
        <li>Subtitle files are always made as well, for uploading to YouTube or LinkedIn.</li>
        <li>
          Captions follow the voice: the studio listens to each recorded line on this computer and lights every word when it is really spoken. A line it
          cannot hear clearly enough is timed by estimate instead, and the activity log says how many lines were timed from the recording.
        </li>
        <li>
          <b>Music:</b> on the Build step choose <b>No music</b> or one of the studio's own styles (corporate, upbeat, calm, cinematic, Indian classical
          fusion). They are made by the studio itself, so there is nothing to license. A new video starts with the style its script asks for. To use
          your own music instead, upload it under All settings, Captions &amp; branding; only use music you have the right to use.
        </li>
        <li>Background music repeats to fit the video, lowers itself under the voice and fades out.</li>
        <li>
          <b>Sound effects:</b> on the Build step, <b>As the script says</b> plays a short effect where a scene's notes ask for one (in the scene's
          Details: "Sound design" as the scene begins, "Transition" as it ends). Words such as alert, ding, chime, click, pop, rise, impact and whoosh
          are understood. Choose <b>None</b> to switch them off.
        </li>
      </ul>
    ),
  },
  {
    id: "thumbnails",
    title: "Thumbnails",
    body: (
      <>
        <p>
          Every build also draws five sample thumbnails (cover pictures), each in a different layout: a picture from the video, a headline, a call to action and
          your logo. They are on the video's <b>Thumbnails</b> tab, sized 1280 × 720 for YouTube when the video has a 16:9 format.
        </p>
        <p>
          In the <b>Videos</b> list every video has a cover from the moment it is created: its title on a light colour pair with one bold shape, a different
          pair for different titles. Once you upload your own thumbnail image or choose one of the five samples, the card shows that instead.
        </p>
        <ul>
          <li>
            <b>Choose</b> the one you want and download it to upload as the cover on YouTube, LinkedIn or Instagram.
          </li>
          <li>
            The words are automatic (from the title, end card and narration). To set your own, type them under <b>Words on the thumbnails</b>, or press{" "}
            <b>Write them for me</b> for five different headlines. Build again to see them.
          </li>
          <li>
            <b>Show the chosen thumbnail at the start of the video</b> makes every format open with it for about a second. Apps that use the first frame as the
            cover (WhatsApp, LinkedIn and others) then show your thumbnail. The voice and captions start after it.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "formats",
    title: "Formats and finished files",
    body: (
      <ul>
        <li>16:9 for YouTube, LinkedIn and websites; 9:16 for Shorts, Reels and Stories; 4:5 for Instagram and LinkedIn feed; 1:1 for square posts.</li>
        <li>
          On the Build step, under <b>Sizes of each format</b>, every format you tick is always made in Full HD (1080p). Beside it you can
          tick a lighter copy, <b>HD (720p)</b> or <b>SD (480p)</b>, and a <b>WhatsApp</b> version: under 16 MB, so it sends and plays on
          every phone. Each is made from the full-size file, so it adds little time. Full HD is the largest the studio makes; there is no 4K.
        </li>
        <li>Every finished file is checked automatically (size, length, volume, picture). A file that fails is not offered for download; the reason is shown.</li>
        <li>File names are made for you from the product, cut, version, format and language.</li>
        <li>
          <b>Watch on your phone:</b> once a video is built, the last step has <b>Make a phone link</b>. Copy the link to a phone on the same Wi-Fi to
          play or save the finished files there. The link opens a separate watch-only page, never the studio; it stops working when you turn it off or
          close the studio, and a new link is made each time. The first time, Windows may ask to allow Python on private networks: choose Allow.
        </li>
      </ul>
    ),
  },
  {
    id: "publish",
    title: "Finished files and versions",
    body: (
      <>
        <p>
          <To hash="exports">Export Studio</To> is where a video's files are collected. Formats are chosen in one place, the Build step; Export Studio shows them, lets you add a WhatsApp
          version, build, and download each video with its resolution, length, size and check result. It also gives you the caption files, the chosen thumbnail, the soundtrack as a sound file, and
          the project's settings and build record.
        </p>
        <p>
          Finished files stay on this computer and in your <To hash="backups">backups</To>. Building again replaces them, so download a version you want to keep
          as it is, or raise the <b>Version</b> number on the Brief tab before you change the video.
        </p>
      </>
    ),
  },
  {
    id: "resolve",
    title: "Editing in DaVinci Resolve",
    body: (
      <>
        <p>
          DaVinci Resolve is a video editor you can use to finish a video by hand: recut it, colour it, add your own titles or effects. It is optional; the studio
          makes a complete video without it. The free edition of Resolve is enough.
        </p>
        <ol>
          <li>Build the video, then open it in <To hash="exports">Export Studio</To> and press <b>Make the Resolve timeline</b>. It takes a few seconds.</li>
          <li>
            Press <b>Open folder</b> (or <b>Zip</b> to carry it to another computer). In Resolve choose <b>File › Import › Timeline</b> and pick the{" "}
            <Code>.fcpxml</Code> file. If Resolve asks where the clips are, point it at the <Code>media</Code> folder beside that file.
          </li>
          <li>
            Every scene arrives as its own clip in order, with its voice line underneath and the music on a second sound track. The scene clips are clean: the
            logo, captions and fades are not burned in, so you can add your own. The caption file, the logo and the soundtrack as the studio mixed it are in the
            folder too.
          </li>
          <li>
            When you have finished, export from Resolve's Deliver page as MP4 and press <b>Add the edited video</b> in Export Studio. It is kept with the video
            and listed with its other files, with <Code>edited</Code> at the end of its name.
          </li>
        </ol>
        <ul>
          <li>There is one timeline for each format you built. After building again, press <b>Make the timeline again</b> so it matches.</li>
          <li>Adding a second edited video of the same shape replaces the first; the first is moved to the trash folder, not destroyed.</li>
          <li>The studio does not check an edited video's loudness or length, as it does its own files. What you export is what you deliver.</li>
        </ul>
      </>
    ),
  },
  {
    id: "library",
    title: "Media Library",
    body: (
      <>
        <p>
          <To hash="media">Media Library</To> lists every file the studio has made or been given, across all your videos: finished videos, scene clips, scene
          images, characters, voice lines, thumbnails, caption files and your own uploads.
        </p>
        <ul>
          <li>Narrow it down with the search box, the kind of file, the video, and <b>In use only</b>. Switch between a grid and a list at the top right.</li>
          <li>
            Click a file to see it larger, play it, and read where it came from: the description or words it was made from, the model, the attempt, when it was made,
            its size and its checksum.
          </li>
          <li>Earlier attempts that a video no longer uses stay in the library; the studio never deletes them.</li>
        </ul>
      </>
    ),
  },
  {
    id: "automations",
    title: "Automations",
    body: (
      <>
        <p>
          <To hash="automations">Automations</To> shows what the studio does by itself when you press Save and build video, step by step, and what it relies on.
        </p>
        <ul>
          <li>
            <b>Services and programs</b> lists Sarvam, Google Flow, fal.ai, the studio writer and FFmpeg, whether each is ready, and how much has been made
            and spent with it. <b>Check now</b> asks Google Flow whether it is connected and its window visible.
          </li>
          <li>
            <b>Recent activity</b> lists the jobs the studio ran, newest first, with the reason for any that stopped.
          </li>
          <li>The one thing you can switch on is a backup after every successful build.</li>
        </ul>
      </>
    ),
  },
  {
    id: "backups",
    title: "Backups",
    body: (
      <>
        <p>
          <To hash="backups">Backups</To> is where you make sure your work exists somewhere besides this computer.
        </p>
        <ul>
          <li>
            <b>Google Drive, OneDrive or Dropbox:</b> install the service's app on this computer and sign in; it then shows as Ready. Press <b>Use Google Drive</b>
            (or the others), then Save these settings and <b>Back up now</b>. The studio copies into a "Knobly Studio Backup" folder inside it and the app uploads it.
            The copy waits on this computer's drive until it is uploaded, so the studio skips a place that would leave less than 5 GB free.
          </li>
          <li>
            <b>External drive or folder:</b> press Add a folder and type its path (for example <Code>E:\KnoblyStudioBackup</Code> on an external disk). Everything
            generated is copied there and checked; later backups only add what is new.
          </li>
          <li>
            <b>Check every backed-up file</b> reads the whole backup again and compares it with the originals. Do this now and then.
          </li>
          <li>
            <b>Back up after every successful build</b> does it for you each time.
          </li>
          <li>
            <b>Download .zip</b> gives you one video complete in a single file, to keep or to move to another computer.
          </li>
        </ul>
        <p>Until a backup place is chosen, nothing the studio makes exists anywhere but this computer.</p>
      </>
    ),
  },
  {
    id: "social",
    title: "Posting to YouTube, Instagram and LinkedIn",
    body: (
      <>
        <p>
          Once a video is built, the last step has <b>Post to social media</b>. Tick the accounts, check the title and text, choose the shape for each
          (16:9 for YouTube, 9:16 for an Instagram Reel or a YouTube Short, 4:5 for LinkedIn) and press <b>Post</b>. Nothing goes out until you confirm.
          Each platform is tried on its own, so if one refuses the others still post. <b>Already posted</b> keeps the link to every post.
        </p>
        <p>
          On YouTube the video goes up as <b>Only me</b> unless you choose otherwise, so you can check it in YouTube Studio first; the caption file and
          the chosen thumbnail are added too. Instagram and LinkedIn posts are public the moment they are posted. To take a post back, delete it on
          the platform itself.
        </p>
        <p>
          Each platform asks for a one-time setup with your own free developer app. The keys go into the keys file (
          <Code>D:\_cache\ai-keys.env</Code>), one per line as <Code>NAME=value</Code>; restart the studio afterwards. <To hash="settings">Settings</To>{" "}
          shows what is connected and what is missing.
        </p>
        <ol>
          <li>
            <b>YouTube:</b> in Google Cloud Console create a project, enable <b>YouTube Data API v3</b>, set up the consent screen (add yourself as a
            test user), then create an <b>OAuth client ID</b> of type <b>Desktop app</b>. Put its two values in the keys file as{" "}
            <Code>YOUTUBE_CLIENT_ID</Code> and <Code>YOUTUBE_CLIENT_SECRET</Code>. In Settings press <b>Connect</b> and sign in to the Google account
            that owns the channel. You stay connected until you disconnect.
          </li>
          <li>
            <b>LinkedIn:</b> at linkedin.com/developers create an app, and on its Products tab add <b>Share on LinkedIn</b> and{" "}
            <b>Sign In with LinkedIn using OpenID Connect</b>. On the Auth tab add the redirect URL <Code>http://localhost:8765/oauth/linkedin</Code>.
            Put the Client ID and Client Secret in the keys file as <Code>LINKEDIN_CLIENT_ID</Code> and <Code>LINKEDIN_CLIENT_SECRET</Code>, then
            press <b>Connect</b> in Settings. The sign-in lasts 60 days. If LinkedIn will not accept that redirect URL, use the token generator on the
            app's Auth tab instead and put the token in the keys file as <Code>LINKEDIN_TOKEN</Code>. Posts go to your own profile, not a company page.
          </li>
          <li>
            <b>Instagram:</b> the account must be a Business or Creator account. At developers.facebook.com create an app with the Instagram product,
            add your Instagram account to it, and press <b>Generate token</b>. Put the token in the keys file as <Code>INSTAGRAM_TOKEN</Code>. It lasts
            60 days. Instagram's documentation says sending a video file from a computer needs a token made through <b>Facebook Login for Business</b>{" "}
            (an Instagram account linked to a Facebook Page); if the first post is refused for that reason, make the token that way instead. The same
            key name is used for both.
          </li>
        </ol>
        <p>
          The studio only ever receives permission to post. Your passwords are typed on the platform's own page, never in the studio, and the sign-in
          details are kept beside the keys file, not in the video projects.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Sharing the studio with testers",
    body: (
      <>
        <p>
          Friends can try the studio from their own computers through a private web link, while it keeps running on this computer. In{" "}
          <To hash="settings">Settings</To>, under <b>Share with testers</b>, choose a password for yourself and press <b>Start sharing</b>. The
          studio shows a <b>link</b> and a <b>tester password</b>: send both to your testers. Note the tester password down; it is shown only when
          it is made.
        </p>
        <ul>
          <li>
            <b>Everyone signs in while sharing is on</b>, you included: you with your own password, testers with theirs. <b>Sign out</b> is at the
            top right. <b>Stop sharing</b> removes the login and ends the link.
          </li>
          <li>
            <b>What testers can do:</b> make new videos from a description, source material or their own script, animate scenes, record the voice,
            build, watch and download. They see only videos made by testers, never yours.
          </li>
          <li>
            <b>What testers cannot do:</b> open Settings, keys, brand kits, the Media Library, Automations or Backups; post to
            social media; use Google Flow, Veo or paid generation; read your private Google files; or delete anything of yours.
          </li>
          <li>
            <b>Daily allowance:</b> all testers together can animate 6 scenes and make 60 writing requests (scripts, descriptions, suggestions) a
            day. Settings shows how much is used. The numbers are in <Code>config\settings.yaml</Code> under <Code>sharing</Code>.
          </li>
          <li>
            <b>One at a time:</b> the studio does one build or animation at a time, so a tester may have to wait for another to finish, and this
            computer must stay on.
          </li>
          <li>
            <b>The link</b> is made by a free tool from Cloudflare called <Code>cloudflared</Code>. If Settings says it is missing, install it once:
            open PowerShell and run <Code>winget install Cloudflare.cloudflared</Code>, then press <b>New link</b>. The link changes each time
            sharing starts or the studio is restarted, so send testers the new one. <b>New tester password</b> shuts out anyone you no longer want.
          </li>
          <li>
            Share the link only with people you trust. A tester's description and script are read by the studio on this computer, so treat testers as
            guests in your studio, not as strangers.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "samples",
    title: "Samples: what an animated scene can look like",
    body: (
      <>
        <p>
          <To hash="samples">Samples</To> holds eight ten-second videos: a product screen, an explainer, a line chart, a world map, a street map, a bar chart, a donut
          chart and a grid of dots. Click one to play it large; <b>Download</b> saves the file.
        </p>
        <p>
          They are also what the studio's animator studies before it writes a scene of yours, so they show the standard to expect. They are not videos of yours:
          they do not appear under Videos and cannot be edited in the studio. The files are kept in <Code>D:\VideoPipeline\demos</Code>; an MP4 put in that folder
          appears on the page.
        </p>
      </>
    ),
  },
  {
    id: "trouble",
    title: "If something goes wrong",
    body: (
      <ul>
        <li>
          <b>"Cannot reach the studio"</b>: the black window was closed. Start the studio again and reload the page.
        </li>
        <li>
          <b>The build stopped</b>: the reason is shown in red on the Finished files tab, with the activity log under it. Fix what it says and build again; finished steps
          are not repeated.
        </li>
        <li>
          <b>"Over budget"</b>: raise the spending limit on the Voiceover tab (rupees) or the Scenes tab (dollars), or shorten the video.
        </li>
        <li>
          <b>"Key needed"</b>: add the key shown in <To hash="settings">Settings</To> to the keys file and restart the studio.
        </li>
        <li>
          <b>Buttons are greyed out</b>: the studio works on one video at a time. Wait for the job shown at the top of the page to finish.
        </li>
      </ul>
    ),
  },
]

export function Guide() {
  return (
    <>
        <p>
          <b>Stopping something that is running:</b> while a video is being built, a scene animated, or clips, images or voice made, the progress box has a{" "}
          <b>Stop</b> button. Everything finished before you stop is kept, and the rest is simply made the next time. Backups have no Stop
          button: they always run to the end so nothing is left half-copied.
        </p>
      <PageHeader title="User Guide" hint="How to make, check and share videos with the studio." />
      <div className="grid items-start gap-8 wide:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Guide contents" className="top-20 rounded-xl border bg-card p-3 wide:sticky">
          <ol className="space-y-0.5 text-sm">
            {SECTIONS.map((section, index) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => document.getElementById("guide-" + section.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="flex w-full gap-2 rounded-md px-2 py-1.5 text-left text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="w-5 shrink-0 font-mono text-xs leading-5">{index + 1}</span>
                  {section.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="max-w-3xl min-w-0 space-y-10">
          {SECTIONS.map((section, index) => (
            <section
              key={section.id}
              id={"guide-" + section.id}
              className="scroll-mt-20 [&_li]:leading-relaxed [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_p]:leading-relaxed [&_p+p]:mt-3 [&_p+ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ul+p]:mt-3"
            >
              <h2 className="mb-3 flex items-baseline gap-2.5 border-b pb-2 font-heading text-lg font-bold tracking-tight">
                <span className="font-mono text-sm font-normal text-muted-foreground">{index + 1}</span>
                {section.title}
              </h2>
              {section.body}
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
