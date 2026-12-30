package com.vendorinbox.extraction;

import static org.assertj.core.api.Assertions.assertThat;

import com.vendorinbox.domain.Enums.ContentFormat;
import org.junit.jupiter.api.Test;

class FormatDetectorTest {

    @Test
    void detectsJsonObjectsAndArrays() {
        assertThat(FormatDetector.detect("{\"numero\": \"A-1\"}")).isEqualTo(ContentFormat.JSON);
        assertThat(FormatDetector.detect("  [1, 2]  ")).isEqualTo(ContentFormat.JSON);
    }

    @Test
    void brokenJsonFallsBackToText() {
        assertThat(FormatDetector.detect("{not json at all")).isEqualTo(ContentFormat.TEXT);
    }

    @Test
    void detectsXmlWithOrWithoutProlog() {
        assertThat(FormatDetector.detect("<?xml version=\"1.0\"?><factura/>")).isEqualTo(ContentFormat.XML);
        assertThat(FormatDetector.detect("<factura><numero>1</numero></factura>")).isEqualTo(ContentFormat.XML);
    }

    @Test
    void detectsCsvWithCommaOrSemicolon() {
        assertThat(FormatDetector.detect("numero,total\nA-1,100")).isEqualTo(ContentFormat.CSV);
        assertThat(FormatDetector.detect("numero;emisor;total\nA-1;ACME;100\nA-2;ACME;50")).isEqualTo(ContentFormat.CSV);
    }

    @Test
    void ordinaryTextIsText() {
        assertThat(FormatDetector.detect("Factura A, numero 0001-123, total 100\nGracias")).isEqualTo(ContentFormat.TEXT);
        assertThat(FormatDetector.detect("")).isEqualTo(ContentFormat.TEXT);
    }
}
