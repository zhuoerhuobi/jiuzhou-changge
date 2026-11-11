"""《衣冠》全部生成素材的提示词存档。mk.py 按这里出图，存成 assets/<名>.webp。
人偶部件图一律透明底、自左向右按约定次序排开，engine.split_sheet 据此切块。"""

STYLE = ("Cut-paper collage illustration in the manner of classic Chinese paper-cut animation: flat matte gouache colour shapes with fine handmade-paper grain, "
         "crisp scissor-cut edges, a restrained palette of mineral pigments, a few thin darker crease lines inside the shapes for folds and seams, "
         "no black outlines, no gradients, no cast shadows, no text. People are FACELESS: the face is a plain blank skin-tone shape with no eyes, eyebrows, nose or mouth.")

Y = ("crossed collar closing to the wearer's right, so that seen from the front it reads as a lowercase letter y "
     "(the outer lapel runs from the viewer's right shoulder diagonally down to the viewer's left waist)")


def sheet(who, pieces, more=''):
    rows = ' '.join(f'{i + 1}) {p};' for i, p in enumerate(pieces))
    return (f"Puppet parts sheet for cut-out animation on a fully transparent background. {STYLE} Same paper-cut technique, paper grain, skin tone, "
            f"head size and body proportions as the reference sheet. {who}, head seen in strict SIDE VIEW (profile) facing RIGHT, body pieces seen from the front. "
            f"Draw SEPARATE pieces, clearly spaced apart with wide gaps so that no two pieces touch, each piece complete (including areas hidden when assembled), "
            f"all at the same scale as parts of one standing figure about 900 pixels tall, arranged in a single row from left to right in exactly this order: {rows} "
            f"{more} No assembled figure, no labels, nothing else.")


def prop(desc):
    return f"Stage prop for cut-out animation on a fully transparent background. {STYLE} {desc} Nothing else."


def plate(desc):
    return f"Opaque backdrop for a paper-theatre stage, wide. {STYLE} {desc} Very simple large shapes, generous empty space, muted and dark-toned overall like aged silk."


SHOES = ['one flat dark cloth shoe pointing right', 'a second identical shoe']
MAN = 'One adult man'
WOMAN = 'One adult woman, a little slighter than the man in the reference'

SPEC = {
    # ---------- 定调时出的（m-zhou 是全部人偶的风格参照） ----------
    'm-zhou': dict(prompt=sheet(MAN + ' of the Western Zhou period', [
        'head in profile with black hair bound in a topknot with a hairpin, and the neck',
        'torso wearing a dark indigo crossed-collar jacket reaching the hips, tied with a plain ochre cloth belt, without arms and without head',
        'one upper arm in a dark indigo sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a fairly narrow dark indigo sleeve with the hand, hanging straight down',
        'a long wrapped skirt in dull cinnabar red from waist to ankles, a soft bell shape with a few vertical fold lines',
        'a narrow rectangular knee-apron (bixi) in pale ochre'] + SHOES)),
    's01-back': dict(transparent=False, prompt=plate(
        'A quiet dawn landscape built from five or six overlapping layers of torn and cut paper: a pale warm sky with a small low sun disc at upper right, '
        'receding ranges of loess hills in bronze green, grey-green and ochre fading into mist, and a broad bare earthen ground plane in the lower third. No people, no buildings, no trees.')),
    's01-altar': dict(prompt=prop(
        'A low rammed-earth altar terrace with three wide steps on its right side, seen from the side, in ochre and umber paper; standing on the terrace a large bronze ding tripod cauldron '
        'in verdigris green with a simple geometric band, and beside it a tall wooden pole with a narrow tattered cinnabar-red banner. One compact group.')),
    's01-fg': dict(prompt=prop(
        'Two separate clumps of dry grasses, reeds and a few small stones in dark umber, olive and ochre paper, drawn large: one clump at the far left bottom corner and one at the far right bottom corner, '
        'the whole middle of the image empty.')),

    # ---------- 他 ----------
    'm-shenyi': dict(ref=['m-zhou'], prompt=sheet(MAN + ' of the Warring States period wearing a one-piece wrapped deep robe (shenyi)', [
        'head in profile, black hair in a topknot under a small dark cap tied with a cord under the chin, and the neck',
        f'the upper body of an ochre-yellow robe, {Y}, the collar edged with a wide plain VERMILION RED band, a narrow dark sash at the waist, without arms and without head',
        'one upper arm in a wide ochre-yellow sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a very wide hanging ochre-yellow sleeve that narrows to a cuff edged with a vermilion red band, with the hand',
        'the lower part of the wrapped robe from waist to the ground in ochre-yellow, with a wide plain vermilion red band spiralling diagonally around it twice and running along the hem',
        'one dark shoe with a slightly upturned toe pointing right', 'a second identical shoe'])),
    'm-han': dict(ref=['m-zhou'], prompt=sheet(MAN + ', a Han dynasty official in a long straight robe (paofu)', [
        'head in profile wearing a black jinxian official cap with a forward-sloping front ridge, tied under the chin, and the neck',
        f'the upper body of a deep black-brown robe, {Y}, with two white inner collar layers showing and a cinnabar red collar band, a red cloth sash at the waist, without arms and without head',
        'one upper arm in a very wide black-brown sleeve, shoulder to elbow, hanging straight down',
        'one forearm in an extremely wide, deep, bag-like hanging black-brown sleeve gathered to a narrow cuff with a red band, with the hand',
        'the lower part of the robe from waist to ankles in black-brown, straight front edge and straight level hem with a cinnabar red band along the hem',
        'one black shoe with a square toe pointing right', 'a second identical shoe'])),
    'm-tang': dict(ref=['m-zhou'], prompt=sheet(MAN + ', a Tang dynasty man in a round-collar robe', [
        'head in profile wearing a black futou headwrap, a soft black cloth cap with a low rounded knot above the forehead and two soft cloth tails hanging behind the neck, and the neck',
        'the upper body of a plain pale warm-grey round-collar robe: close plain round neckline, a narrow black leather belt with small square gold plaques at the waist, without arms and without head',
        'one upper arm in a narrow pale warm-grey sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a narrow pale warm-grey sleeve with the hand',
        'the lower part of the robe from waist to ankles in pale warm-grey, with one horizontal seam band across it at knee level',
        'one black leather boot pointing right', 'a second identical boot'])),
    'm-song': dict(ref=['m-zhou'], prompt=sheet(MAN + ', a Song dynasty official in everyday dress', [
        'head in profile wearing a stiff black futou cap with two long, thin, straight horizontal wings, and the neck',
        'the upper body of a green round-collar tunic with a close round neckline, a leather belt with several short hanging straps at the waist, without arms and without head',
        'one upper arm in a narrow green sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a narrow green sleeve with the hand',
        'the short skirt of the tunic from waist to just below the knee in green, slightly flared',
        'one tall black leather riding boot reaching the knee, upright, toe pointing right', 'a second identical tall boot'])),
    'm-ming': dict(ref=['m-zhou'], prompt=sheet(MAN + ', a Ming dynasty official', [
        'head in profile wearing a black gauze official cap (wushamao) with a rounded two-tier crown and one short oval wing showing at the back, and the neck',
        'the upper body of a crimson red round-collar robe with a close round neckline and a plain empty chest (no badge), a loose black hoop belt with jade plaques at the waist, without arms and without head',
        'one upper arm in a very wide crimson sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a very wide hanging crimson sleeve with the hand',
        'the lower part of the robe from waist to ankles in crimson red with a few vertical pleats at the sides',
        'one black boot with a white sole pointing right', 'a second identical boot',
        'a square rank badge (buzi) showing a white crane among clouds on a dark blue ground with a gold border'])),
    'm-qing': dict(ref=['m-zhou'], prompt=sheet(MAN + ' of the Qing dynasty', [
        'bare head in profile with the front half of the scalp shaved and the black hair at the back gathered tight at the nape, no queue attached, and the neck',
        'one long thin braided black queue, hanging straight down, about as long as the torso',
        'a small round black skullcap with a red knot on top',
        'the upper body of a dark navy riding jacket (magua): hip length, plain round collarless neckline, a plain centre front seam with NO buttons, without arms and without head',
        'one upper arm in a dark navy sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a dark navy sleeve showing a narrow blue cuff, with the hand',
        'the lower part of a long robe (changpao) from waist to ankles in muted blue, with a slit at the front hem',
        'one black cloth boot with a white sole pointing right', 'a second identical boot'])),

    # ---------- 她 ----------
    'w-beichao': dict(ref=['m-zhou'], prompt=sheet(WOMAN + ' of the late Northern Dynasties', [
        'head in profile with black hair dressed in two tall looped buns on top of the head, and the neck',
        f'a short close-fitting pale blue-green bodice (ru) that ends at a high waistline just under the bust, {Y}, without arms and without head',
        'one upper arm in a narrow pale blue-green sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a narrow pale blue-green sleeve with the hand',
        'a very long high-waisted skirt of alternating narrow vertical stripes in cinnabar red and cream, from the high waistband to the ground, flaring gently, with a narrow red ribbon tied at the waistband whose two long ends hang down the front',
        'one small shoe with an upturned toe pointing right', 'a second identical shoe'])),
    'w-song': dict(ref=['m-zhou'], prompt=sheet(WOMAN + ' of the Song dynasty, slender', [
        'head in profile with black hair in a high bun held by a small comb, and the neck',
        'the upper body wearing a pale lotus-pink beizi overcoat worn open in front, its two straight collar bands running parallel down the open front, over a cinnabar red chest wrap, without arms and without head',
        'one upper arm in a narrow pale pink sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a long narrow pale pink sleeve with the hand',
        'the lower part: the long pink beizi continuing from the waist to mid-calf, open down the front with slits at the sides, over an off-white finely pleated skirt that reaches the ground',
        'one small pale shoe pointing right', 'a second identical shoe'])),
    'w-ming': dict(ref=['m-zhou'], prompt=sheet(WOMAN + ' of the Ming dynasty', [
        'head in profile with the hair dressed up under a small rounded black wire-mesh cap (diji) with a few gold hairpins, and the neck',
        f'the upper body of a deep blue hip-length jacket (ao), {Y}, with a white collar guard strip, without arms and without head',
        'one upper arm in a wide deep blue sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a very wide curved deep blue sleeve that narrows to a small cuff (pipa sleeve), with the hand',
        'a long mamian horse-face skirt in cinnabar red from waist to the ground: a flat smooth panel at the centre, dense vertical pleats at both sides, a woven gold band at knee level and another along the hem',
        'one small dark shoe pointing right', 'a second identical shoe'])),
    'w-qi': dict(ref=['m-zhou'], prompt=sheet(WOMAN + ', a Manchu woman of the late Qing dynasty', [
        'head in profile wearing a liangbatou, a wide flat two-winged black headdress set across the top of the head with one large pink flower and a hanging tassel, and the neck',
        'the upper body of a straight loose lilac robe with a narrow standing collar and a front flap curving to close at the side, edged with a wide black-and-pale-blue trim band, without arms and without head',
        'one upper arm in a wide lilac sleeve, shoulder to elbow, hanging straight down',
        'one forearm in a wide lilac sleeve ending in broad black-and-pale-blue cuff bands, with the hand',
        'the lower part of the straight robe from waist to ankles in lilac, with the black-and-pale-blue trim band running down one side slit and along the hem',
        'one embroidered shoe on a tall narrow platform sole (flowerpot sole) pointing right', 'a second identical shoe'])),
}


def row(what, pieces, view=''):
    rows = ' '.join(f'{i + 1}) {p};' for i, p in enumerate(pieces))
    return (f"Props sheet for cut-out animation on a fully transparent background. {STYLE} {what} Draw SEPARATE pieces, clearly spaced apart with wide gaps so that no two pieces touch, "
            f"arranged in a single row from left to right in exactly this order: {rows} {view} No labels, nothing else.")


SPEC.update({
    # ---------- 案上 ----------
    's00-table': dict(transparent=False, prompt=plate(
        'The top of a black lacquer table seen from DIRECTLY ABOVE, filling the whole image: deep black-brown lacquer paper with a faint warm sheen, fine handmade grain and a few hairline cracks, '
        'and a single thin cinnabar-red inlaid line forming a rectangle well inside the edges. Completely empty, no objects.')),
    'p-tools': dict(prompt=row('Tailoring tools of ancient China, all seen from DIRECTLY ABOVE lying flat.', [
        'a long narrow bronze ruler with evenly spaced tick marks, lying horizontally',
        'a pair of ancient iron spring shears (one piece of metal bent into a loop at the back with two blades crossing, like sheep shears), blades pointing right',
        'a square stone seal block seen from above with a small carved knob, its edge stained cinnabar red',
        'a thin bone needle threaded with a length of red thread lying in a loose curve'])),
    'p-cloth': dict(prompt=prop('A long rectangular length of plain undyed cream silk cloth laid flat, seen from DIRECTLY ABOVE, lying horizontally and filling most of the image, with slightly uneven cut edges and two or three soft creases.')),
    'p-hand-a': dict(prompt=row('Small hand props seen from the side.', [
        'a pale green jade gui tablet: a flat elongated blade with a pointed top, upright',
        'a rolled bundle of bamboo writing slips tied with cords',
        'a small round wicker basket with an arched handle',
        'a long thin polo mallet lying horizontally, its far end curved into a small crescent hook',
        'a small cinnabar-red ball'])),
    'p-hand-b': dict(prompt=row('Small hand props seen from the side.', [
        'a Chinese writing brush with a bamboo shaft and a black ink-loaded tip, lying diagonally',
        'a dark glazed tea bowl on a small stand',
        'a spray of plum blossom, a thin dark branch with a few pale pink flowers',
        'a traditional Chinese barber\'s razor with a short wide blade folded out from a wooden handle',
        'a pair of plain modern steel scissors, closed, pointing right',
        'a small bronze wine cup'])),
    # ---------- 第 2 场 ----------
    's02-back': dict(transparent=False, prompt=plate(
        'An evening interior-courtyard mood for the Warring States period built from a few layers of cut paper: a deep lacquer-black upper area, a band of dark cinnabar red wall with a faint painted cloud-scroll pattern, '
        'and a plain dark ochre floor in the lower third. No people, no furniture.')),
    's02-hall': dict(prompt=prop(
        'The front of a Warring States timber hall seen straight on: a low stone platform with three steps in the centre, four thick cinnabar-red wooden pillars, a wide dark roof of grey-black tiles with gently upturned eaves, '
        'black lacquer beams, the doorway behind the pillars a plain dark opening. One compact building, wide and low.')),
    's02-elders': dict(ref=['m-zhou'], prompt=row('Four standing family elders of ancient China in long robes, as quiet muted figures in grey-brown and dull ochre paper, full figures about 800 pixels tall, heads in profile facing right.', [
        'an old man with white hair in a topknot, leaning on a staff', 'an old woman with white hair in a low bun, hands folded',
        'a middle-aged man with black hair in a topknot, hands folded in his sleeves', 'a middle-aged woman with black hair in a bun, hands folded in her sleeves'])),
    # ---------- 第 3 场 ----------
    's03-busts': dict(ref=['m-zhou'], prompt=row('Pieces for two half-length figures.', [
        'a man\'s head in profile facing right with black hair bound in a neat topknot with a hairpin, and the neck',
        f'a chest-and-shoulders bust seen from the front wearing a plain dark red robe, {Y}, with a white inner collar, cut off flat at the chest, without head',
        'a man\'s head in profile facing right with long loose unbound black hair hanging down over the back and shoulders, and the neck'])),
    's03-back': dict(transparent=False, prompt=plate(
        'A northern steppe frontier built from a few layers of torn paper: a dusty ochre-yellow sky, two long low ridgelines of bare hills in umber and grey-brown crossing the whole width at mid-height, '
        'and a flat dry plain in dull ochre in the lower third. No people, no trees, no buildings.')),
    's03-rider': dict(prompt=prop(
        'A nomad horse-archer at full gallop towards the right, twisting back in the saddle to draw his bow towards the left (a parting shot): he wears a pointed felt cap, a short belted tunic with narrow sleeves, trousers and soft boots; '
        'the horse is stretched out in a flying gallop with all legs extended, mane and tail streaming. Dark umber and ochre paper, one compact silhouette-like group seen from the side.')),
    's03-chariot': dict(prompt=prop(
        'A Warring States war chariot seen from the side: a shallow rectangular lacquered chariot box on one large spoked wheel, with a pole extending to the right edge (no horses shown); standing in it a faceless warrior in a long robe with very wide hanging sleeves, '
        'head in profile facing right, drawing a bow aimed towards the upper right, his wide sleeve hanging heavily from the bow arm. Black, cinnabar red and ochre paper.')),
    's03-court': dict(transparent=False, prompt=plate(
        'The inside of a Warring States palace hall built from a few layers of cut paper: a row of tall dark cinnabar-red columns receding on both sides, a black lacquer back wall with one large faint gold cloud-scroll motif, '
        'heavy dark hangings at the top, and a plain dark polished floor in the lower third. No people, no throne.')),
    's03-minister': dict(ref=['m-zhou'], prompt=prop(
        'One faceless court minister of the Warring States standing upright as a single complete figure about 900 pixels tall, head in profile facing right with a tall dark cap tied under the chin, body seen from the front in a long dark cinnabar-red deep robe with black borders '
        'and very wide sleeves, both hands folded together inside the sleeves in front of the chest, hem to the ground.')),
    's03-king': dict(ref=['m-zhou'], prompt=prop(
        'One faceless king dressed as a northern nomad horseman, a single complete standing figure about 900 pixels tall, head in profile facing LEFT wearing a pointed cap, in a short knee-length belted tunic with narrow sleeves in ochre and brown, trousers, and tall leather boots, '
        'both arms stretched forward to the left holding out a neatly folded short tunic.')),
    # ---------- 第 4 场 ----------
    's04-back': dict(transparent=False, prompt=plate(
        'A Han dynasty dusk built from a few layers of cut paper: a deep sky shading from dark indigo at the top to dull vermilion near the horizon, a long low rammed-earth city wall in umber crossing the width at mid-height, and a pale beaten-earth road and ground in the lower third. No people.')),
    's04-que': dict(prompt=prop(
        'A pair of Han dynasty que gate towers standing apart with open space between them: each a tall rammed-earth and timber pylon with two stacked tiled roofs with upturned eaves, in umber, black and cinnabar red paper. Two separate towers of equal height, seen straight on.')),
    's04-hats': dict(prompt=row('Three Han dynasty jinxian official caps seen from the side facing right, black, each with a forward-sloping front piece; they differ only in the number of raised ridges (liang) on the sloping front, shown as clear pale gold lines.', [
        'a cap with ONE ridge line', 'a cap with TWO ridge lines', 'a cap with THREE ridge lines'])),
})


def figure(desc):
    return prop(f"One faceless figure as a single complete standing cut-out about 900 pixels tall, head in profile facing right, body seen from the front, in the same paper-cut technique and proportions as the reference sheet. {desc}")
