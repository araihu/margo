package margo

import (
	"slices"

	"github.com/a-h/templ"
)

// RenderResult is an immutable render projection safe for concurrent access.
type RenderResult struct {
	content             templ.Component
	metadata            Metadata
	assets              AssetSet
	diagnostics         []Diagnostic
	htmlRequirements    HTMLRequirements
	documentFingerprint DocumentFingerprint
	runtimeTasks        []runtimeTaskTemplate
	target              RenderTarget
	allowUnsafeHTML     bool
}

// Target returns the normalized output target used for this render.
func (r *RenderResult) Target() RenderTarget {
	if r == nil {
		return ""
	}
	return r.target
}

// Content returns the immutable templ component.
func (r *RenderResult) Content() templ.Component {
	if r == nil {
		return nil
	}
	return r.content
}

// Metadata returns a defensive metadata copy.
func (r *RenderResult) Metadata() Metadata {
	if r == nil {
		return Metadata{}
	}
	return r.metadata.clone()
}

// Assets returns a defensive asset copy.
func (r *RenderResult) Assets() AssetSet {
	if r == nil {
		return AssetSet{}
	}
	return r.assets.clone()
}

// Diagnostics returns a defensive diagnostic slice.
func (r *RenderResult) Diagnostics() []Diagnostic {
	if r == nil {
		return nil
	}
	return cloneDiagnostics(r.diagnostics)
}

func (r *RenderResult) projectedHTMLRequirements() HTMLRequirements {
	if r == nil {
		return HTMLRequirements{}
	}
	requirements := r.htmlRequirements.List()
	// The same compiled document may be rendered interactively and for
	// print or slides. Static projections still need Mermaid to draw SVGs.
	if r.target == TargetDeck || r.target == TargetPDF {
		viewerAsset := func(id string) bool {
			return id == "margo.media-viewer" || id == "margo.media-viewer.styles"
		}
		requirements = slices.DeleteFunc(requirements, func(req HTMLRequirement) bool {
			return viewerAsset(req.ID)
		})
		for i := range requirements {
			requirements[i].LoadAfter = slices.DeleteFunc(requirements[i].LoadAfter, viewerAsset)
		}
	}
	return HTMLRequirements{requirements: requirements}
}
