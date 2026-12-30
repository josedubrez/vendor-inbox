package com.vendorinbox.extraction;

import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.ExtractedFields;

/** Extracts structured fields from raw document text. */
public interface FieldExtractor {
    ExtractedFields extract(DocType type, String content);
}
