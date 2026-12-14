package flickerloop3

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

var (
	alice = testutils.TestAddress("alice")
	bob   = testutils.TestAddress("bob")
	carol = testutils.TestAddress("carol")
	dave  = testutils.TestAddress("dave")
)

// ---- validation ----

func TestNormalizeFramePads(cur realm, t *testing.T) {
	got := normalizeFrame("ab\ncd", 4, 3)
	uassert.Equal(t, "ab  \ncd  \n    ", got)

	// the two characters \n split rows too, so frames fit on one gnokey line
	uassert.Equal(t, "x \n y", normalizeFrame("x\\n y", 2, 2))

	// CRLF and trailing blank rows and spaces are tolerated
	uassert.Equal(t, "o ", normalizeFrame("o   \r\n\n\n", 2, 1))
}

func TestNormalizeFrameRejects(cur realm, t *testing.T) {
	uassert.PanicsContains(t, cur, "frame is empty", func() { normalizeFrame("   \n  ", 4, 4) })
	uassert.PanicsContains(t, cur, "frame has 3 rows", func() { normalizeFrame("a\nb\nc", 4, 2) })
	uassert.PanicsContains(t, cur, "row 2 is 5 characters wide", func() { normalizeFrame("ok\nfives", 4, 2) })
	uassert.PanicsContains(t, cur, "non-printable", func() { normalizeFrame("a\tb", 4, 2) })
	uassert.PanicsContains(t, cur, "non-printable", func() { normalizeFrame("caf\xc3\xa9", 8, 2) })
	uassert.PanicsContains(t, cur, "backtick", func() { normalizeFrame("a`b", 4, 2) })
}

func TestValidateTitleAndSize(cur realm, t *testing.T) {
	uassert.Equal(t, "Kettle", validateTitle("  Kettle "))
	uassert.PanicsContains(t, cur, "title is empty", func() { validateTitle("   ") })
	uassert.PanicsContains(t, cur, "max 48", func() { validateTitle(strings.Repeat("x", 49)) })
	uassert.PanicsContains(t, cur, "non-printable", func() { validateTitle("bad\ntitle") })
	uassert.PanicsContains(t, cur, "width must be", func() { validateSize(0, 4, 6) })
	uassert.PanicsContains(t, cur, "width must be", func() { validateSize(MaxWidth+1, 4, 6) })
	uassert.PanicsContains(t, cur, "height must be", func() { validateSize(4, MaxHeight+1, 6) })
	uassert.PanicsContains(t, cur, "fps must be", func() { validateSize(4, 4, 0) })
	uassert.NotPanics(t, cur, func() { validateSize(MaxWidth, MaxHeight, MaxFPS) })
}

// ---- seeds ----

func TestSeededWall(cur realm, t *testing.T) {
	urequire.True(t, LoopCount() >= 3)
	uassert.True(t, PublishedCount() >= 2)
	uassert.Equal(t, 6, FrameCount(1))
	uassert.True(t, strings.Contains(Frame(1, 0), "c[_]"))
	uassert.True(t, strings.Contains(Frame(2, 0), "_||_"))
	uassert.True(t, openJams.Has(idKey(3)))
}

func TestExtraSeeds(cur realm, t *testing.T) {
	urequire.True(t, LoopCount() >= 3+len(extraSeeds()))
	uassert.True(t, PublishedCount() >= 2+len(extraSeeds()))
	for i, s := range extraSeeds() {
		id := 4 + i
		l := getLoop(id)
		uassert.Equal(t, s.title, l.title)
		uassert.Equal(t, len(s.frames), FrameCount(id))
		uassert.True(t, len(s.frames) >= 6 && len(s.frames) <= 12)
		uassert.True(t, l.published)
		for j := range s.frames {
			uassert.Equal(t, s.width*s.height+s.height-1, len(Frame(id, j)))
		}
	}
	out := Render("")
	uassert.True(t, strings.Contains(out, "Hearth Fire"))
}

// ---- solo loops ----

func TestSoloLoopFlow(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := CreateLoop(cross(cur), "Kettle", 6, 2, 8)
	uassert.Equal(t, 1, AddFrame(cross(cur), id, " ( )\n[___]"))

	// a draft cannot be published with one frame
	uassert.AbortsContains(t, cur, "at least 2 frames", func() { Publish(cross(cur), id) })
	// drafts do not show in the gallery and cannot be read frame by frame
	uassert.False(t, gallery.Has(idKey(id)))
	uassert.PanicsContains(t, cur, "not published", func() { Frame(id, 0) })

	uassert.Equal(t, 2, AddFrame(cross(cur), id, " (~)\\n[___]"))
	uassert.Equal(t, 3, AddFrame(cross(cur), id, "oops"))
	RemoveFrame(cross(cur), id, 2)
	ReplaceFrame(cross(cur), id, 1, " (~~)\n[___]")
	uassert.Equal(t, 2, FrameCount(id))

	// only the creator edits
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "only the creator", func() { AddFrame(cross(cur), id, "x") })
	uassert.AbortsContains(t, cur, "only the creator", func() { Publish(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "row 1 is 7 characters wide", func() { AddFrame(cross(cur), id, "toowide") })
	uassert.AbortsContains(t, cur, "frame 5 does not exist", func() { ReplaceFrame(cross(cur), id, 5, "x") })
	Publish(cross(cur), id)
	uassert.True(t, gallery.Has(idKey(id)))
	uassert.Equal(t, " (~~) \n[___] ", Frame(id, 1))

	// published loops are frozen
	uassert.AbortsContains(t, cur, "already published", func() { AddFrame(cross(cur), id, "x") })
	uassert.AbortsContains(t, cur, "already published", func() { Publish(cross(cur), id) })
	uassert.AbortsContains(t, cur, "not found", func() { AddFrame(cross(cur), 9999, "x") })
}

func TestMaxFrames(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := CreateLoop(cross(cur), "Counter", 2, 1, 12)
	for i := 0; i < MaxFrames; i++ {
		AddFrame(cross(cur), id, string(rune('A'+i)))
	}
	uassert.AbortsContains(t, cur, "maximum of 24 frames", func() { AddFrame(cross(cur), id, "Z") })
}

// ---- motion by block height ----

func TestFrameIndexAt(cur realm, t *testing.T) {
	l := &loop{frames: []string{"a", "b", "c"}, publishedAt: 100}
	uassert.Equal(t, 0, l.frameIndexAt(100))
	uassert.Equal(t, 1, l.frameIndexAt(101))
	uassert.Equal(t, 2, l.frameIndexAt(102))
	uassert.Equal(t, 0, l.frameIndexAt(103))
	uassert.Equal(t, 1, l.frameIndexAt(1001))
	uassert.Equal(t, 0, l.frameIndexAt(5)) // before publishing: first frame
}

func TestCurrentFrameAdvancesWithBlocks(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := CreateLoop(cross(cur), "Blink", 3, 1, 2)
	AddFrame(cross(cur), id, "o o")
	AddFrame(cross(cur), id, "- -")
	AddFrame(cross(cur), id, "^ ^")
	Publish(cross(cur), id)

	uassert.Equal(t, 0, CurrentFrame(id))
	page := Render("anim/" + itoa(id))
	uassert.True(t, strings.Contains(page, "o o"), page)
	uassert.True(t, strings.Contains(page, "frame 1 of 3"), page)

	testing.SkipHeights(1)
	uassert.Equal(t, 1, CurrentFrame(id))
	page = Render("anim/" + itoa(id))
	uassert.True(t, strings.Contains(page, "- -"), page)
	uassert.True(t, strings.Contains(page, "frame 2 of 3"), page)

	testing.SkipHeights(2)
	uassert.Equal(t, 0, CurrentFrame(id))
}

// ---- jams ----

func TestJamSlots(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "2-24 slots", func() { OpenJam(cross(cur), "Solo jam", "", 4, 2, 6, 1) })
	id := OpenJam(cross(cur), "Bounce", "a ball bounces", 4, 2, 6, 3)
	uassert.True(t, openJams.Has(idKey(id)))
	uassert.AbortsContains(t, cur, "this is a jam", func() { AddFrame(cross(cur), id, "o") })
	uassert.PanicsContains(t, cur, "not published", func() { Frame(id, 0) })

	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.Equal(t, 2, DrawSlot(cross(cur), id, 0, "o\n____"))
	uassert.AbortsContains(t, cur, "already drew a slot", func() { DrawSlot(cross(cur), id, 1, " o") })

	testing.SetRealm(testing.NewUserRealm(carol))
	uassert.AbortsContains(t, cur, "slot 0 is already drawn", func() { DrawSlot(cross(cur), id, 0, " o") })
	uassert.AbortsContains(t, cur, "slot 3 does not exist", func() { DrawSlot(cross(cur), id, 3, " o") })
	uassert.AbortsContains(t, cur, "slot -1 does not exist", func() { DrawSlot(cross(cur), id, -1, " o") })
	uassert.AbortsContains(t, cur, "frame has 3 rows", func() { DrawSlot(cross(cur), id, 1, "a\nb\nc") })
	uassert.Equal(t, 1, DrawSlot(cross(cur), id, 2, "  o\n____"))

	// while open, the jam page shows only each frame's bottom edge
	page := Render("anim/" + itoa(id))
	uassert.True(t, strings.Contains(page, "2 of 3 slots drawn"), page)
	uassert.True(t, strings.Contains(page, "|____|"), page)
	uassert.False(t, strings.Contains(page, "|o   |"), page)
	uassert.True(t, strings.Contains(page, "open"), page)

	// the jam host also gets one slot; the last one completes the loop
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.Equal(t, 0, DrawSlot(cross(cur), id, 1, " o\n____"))
	uassert.False(t, openJams.Has(idKey(id)))
	uassert.True(t, gallery.Has(idKey(id)))
	uassert.Equal(t, "o   \n____", Frame(id, 0))

	contributors := Contributors(id)
	uassert.Equal(t, 3, len(contributors))
	uassert.Equal(t, bob, contributors[0])
	uassert.Equal(t, alice, contributors[1])
	uassert.Equal(t, carol, contributors[2])

	testing.SetRealm(testing.NewUserRealm(dave))
	uassert.AbortsContains(t, cur, "already complete", func() { DrawSlot(cross(cur), id, 0, "x") })

	page = Render("anim/" + itoa(id))
	uassert.True(t, strings.Contains(page, "Slot 1 drawn by "+bob.String()), page)
	uassert.True(t, strings.Contains(page, "Slot 3 drawn by "+carol.String()), page)
}

func TestDrawSlotOnSoloLoop(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(dave))
	uassert.AbortsContains(t, cur, "not a jam", func() { DrawSlot(cross(cur), 1, 0, "x") })
}

// ---- applause ----

func TestApplause(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := CreateLoop(cross(cur), "Clap Trap", 2, 1, 2)
	AddFrame(cross(cur), id, "<>")
	AddFrame(cross(cur), id, "><")

	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "only published", func() { Applaud(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(alice))
	Publish(cross(cur), id)
	uassert.AbortsContains(t, cur, "your own loop", func() { Applaud(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.Equal(t, 1, Applaud(cross(cur), id))
	uassert.AbortsContains(t, cur, "already applauded", func() { Applaud(cross(cur), id) })
	uassert.True(t, HasApplauded(id, bob))
	uassert.False(t, HasApplauded(id, carol))

	testing.SetRealm(testing.NewUserRealm(carol))
	uassert.Equal(t, 2, Applaud(cross(cur), id))
	uassert.Equal(t, 2, Applause(id))

	// ranking: the most applauded loop is first and the ranking index has
	// exactly one entry per published loop
	uassert.Equal(t, gallery.Size(), ranking.Size())
	_, first := ranking.GetByIndex(0)
	uassert.Equal(t, id, first.(*loop).id)
	top := Render("top")
	uassert.True(t, strings.Contains(top, "| 1 | [Clap Trap]"), top)
}

// ---- NFTs ----

func TestMint(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := CreateLoop(cross(cur), "Mint Me", 2, 1, 2)
	AddFrame(cross(cur), id, "ab")
	AddFrame(cross(cur), id, "ba")
	uassert.AbortsContains(t, cur, "before minting", func() { Mint(cross(cur), id) })
	Publish(cross(cur), id)

	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "only the loop's creator", func() { Mint(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(alice))
	supply := TotalSupply()
	tid := Mint(cross(cur), id)
	uassert.Equal(t, itoa(id), tid)
	uassert.Equal(t, alice, OwnerOf(tid))
	uassert.Equal(t, int64(1), BalanceOf(alice))
	uassert.Equal(t, supply+1, TotalSupply())
	uassert.AbortsContains(t, cur, "already minted", func() { Mint(cross(cur), id) })
	uassert.True(t, strings.HasSuffix(TokenURI(tid), ":anim/"+tid))

	// bob cannot move alice's token; alice can
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "flickerloop:", func() { TransferFrom(cross(cur), alice, bob, tid) })
	testing.SetRealm(testing.NewUserRealm(alice))
	TransferFrom(cross(cur), alice, bob, tid)
	uassert.Equal(t, bob, OwnerOf(tid))
	page := Render("anim/" + tid)
	uassert.True(t, strings.Contains(page, "Minted as FLKR #"+tid+", held by "+bob.String()), page)
}

func TestMintJamRecordsArtists(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(carol))
	id := OpenJam(cross(cur), "Duet", "", 2, 1, 2, 2)
	DrawSlot(cross(cur), id, 0, "<<")
	testing.SetRealm(testing.NewUserRealm(dave))
	DrawSlot(cross(cur), id, 1, ">>")
	testing.SetRealm(testing.NewUserRealm(dave))
	uassert.AbortsContains(t, cur, "only the loop's creator", func() { Mint(cross(cur), id) })
	testing.SetRealm(testing.NewUserRealm(carol))
	tid := Mint(cross(cur), id)
	uassert.Equal(t, carol, OwnerOf(tid))
	cs := Contributors(id)
	uassert.Equal(t, 2, len(cs))
	uassert.Equal(t, dave, cs[1])
}

// ---- render ----

func TestRenderPages(cur realm, t *testing.T) {
	home := Render("")
	uassert.True(t, strings.Contains(home, "# Flickerloop"), home)
	uassert.True(t, strings.Contains(home, "```text"), home)
	uassert.True(t, strings.Contains(home, "open jams") || strings.Contains(home, "Open jams"), home)

	strip := Render("anim/1/strip")
	uassert.True(t, strings.Contains(strip, "filmstrip"), strip)
	uassert.True(t, strings.Contains(strip, "=o="), strip)
	uassert.True(t, strings.Contains(strip, "c[_]"), strip)
	for _, line := range strings.Split(strip, "\n") {
		uassert.True(t, len(line) <= stripLineWidth, "strip line too wide: "+line)
	}

	frame := Render("anim/1/frame/6")
	uassert.True(t, strings.Contains(frame, "frame 6 of 6"), frame)
	uassert.True(t, strings.Contains(frame, ":anim/1/frame/1)"), frame) // next wraps around
	uassert.True(t, strings.Contains(Render("anim/1/frame/7"), "No such frame"))

	uassert.True(t, strings.Contains(Render("jams"), "Last Call"))
	uassert.True(t, strings.Contains(Render("help"), "-func DrawSlot"))
	uassert.True(t, strings.Contains(Render("anim/999"), "No such loop"))
	uassert.True(t, strings.Contains(Render("anim/abc"), "No such loop"))
	uassert.True(t, strings.Contains(Render("nope/nope/nope"), "Not on the wall"))

	// pagination: newest first, 4 per page
	uassert.True(t, strings.Contains(Render("?page=2"), "###"))
	uassert.True(t, strings.Contains(Render("?page=abc"), "Bad page number") || strings.Contains(Render("?page=abc"), "###"))
}

func TestRenderEscapesTitles(cur realm, t *testing.T) {
	testing.SetRealm(testing.NewUserRealm(dave))
	id := CreateLoop(cross(cur), "[click](https://evil.example)", 2, 1, 2)
	AddFrame(cross(cur), id, "..")
	AddFrame(cross(cur), id, "::")
	Publish(cross(cur), id)
	page := Render("anim/" + itoa(id))
	uassert.False(t, strings.Contains(page, "[click](https://evil.example)"), page)
}
