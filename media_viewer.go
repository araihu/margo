package margo

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"

	goshtosoassets "github.com/araihu/goshtoso/assets"
	"github.com/araihu/goshtoso/components/mediaviewer"
	"github.com/araihu/goshtoso/components/mediaviewport"
	"github.com/araihu/goshtoso/expressions"
)

func mediaViewerRequirements() ([]HTMLRequirement, error) {
	styles, err := EmbeddedAsset("media-viewer.css")
	if err != nil {
		return nil, err
	}
	script, err := EmbeddedAsset("media-viewer.js")
	if err != nil {
		return nil, err
	}
	return []HTMLRequirement{
		{ID: "margo.media-viewer.styles", Kind: HTMLStylesheet, LocalURL: "/margo-assets/media-viewer.css",
			LoadAfter: []string{"margo.document.styles"}, Inline: styles},
		{ID: "margo.media-viewer", Kind: HTMLScript, LocalURL: "/margo-assets/media-viewer.js",
			LoadAfter: []string{"margo.media-viewer.styles"}, Inline: script},
	}, nil
}

// Bundle the public runtime and one inert, content-free component. Documents
// keep their own images, accessible sources and captions even without scripts.
func mediaViewerAsset(name string, adapter []byte) ([]byte, error) {
	if name == "media-viewer.css" {
		styles, err := goshtosoassets.ReadFile(strings.TrimPrefix(mediaviewport.StylesURL, "/assets/"))
		if err != nil {
			return nil, err
		}
		return bytes.Join([][]byte{[]byte("@layer goshtoso {"), styles, []byte("}"), adapter}, []byte("\n")), nil
	}
	script, err := goshtosoassets.ReadFile(strings.TrimPrefix(mediaviewer.ScriptURL, "/assets/"))
	if err != nil {
		return nil, err
	}
	var shell bytes.Buffer
	viewer := mediaviewer.MediaViewer(mediaviewer.Config{ID: "margo-viewer"}).WithExpressions(expressions.MediaViewer{
		ExpandLabel: "Expand", CloseLabel: "Close expanded view", FullscreenLabel: "Fullscreen",
	})
	if err := viewer.Render(context.Background(), &shell); err != nil {
		return nil, err
	}
	markup, err := json.Marshal(shell.String())
	if err != nil {
		return nil, err
	}
	return bytes.Join([][]byte{script, []byte(";(function(viewerHTML) {"), adapter, []byte("})("), markup, []byte(");")}, []byte("\n")), nil
}
