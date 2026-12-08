# Output options and security (출력 옵션과 보안)

> 출력 옵션은 PDF 파일이 페이지 말고 무엇을 담을지 정합니다. 뷰어가 보여 주는 메타데이터, 파일 이름, 비밀번호와 권한, 이미지 압축 방식입니다.

**이 문서에서 배우는 것**

- `Document`에 제목·작성자 등 메타데이터를 넣는 법
- 다운로드 파일 이름을 정하고 `security`로 PDF를 보호하는 법
- `imageCompression`과 `xmpMetadata`가 파일을 어떻게 바꾸는지

## 무엇인가요

PDF 파일은 페이지만이 아닙니다. 뷰어가 창 제목과 "문서 속성"에 보여 주는 제목과 작성자가 있습니다. 비밀번호가 있어야 열리게 하거나, 자유롭게 열리되 복사와 편집은 막도록 암호화할 수 있습니다. 이미지는 더 세게 또는 덜 세게 압축해 저장할 수 있습니다. behavon-jspdfex는 이것을 두 곳에서 설정합니다. 문서 자체를 설명하는 `Document`의 속성과, 이번 출력 하나를 설명하는 렌더링 설정입니다.

내장 보호는 jsPDF가 제공하는 표준 PDF 암호화로, 40비트 키의 RC4입니다. 가벼운 열람을 막고 뷰어가 권한을 지키게 하지만 강한 암호화는 아닙니다. 기밀을 지켜야 하는 파일은 렌더링 뒤에 전용 도구로 바이트를 다시 암호화하세요.

## 가장 작은 예제

```tsx
import { Document, Page, Text, downloadPdf } from 'behavon-jspdfex';

const Report = () => (
  <Document title="분기 보고서" author="재무팀" subject="3분기 실적" keywords="분기, 재무">
    <Page p={48}>
      <Text size={20} bold>분기 보고서</Text>
    </Page>
  </Document>
);

await downloadPdf(<Report />, 'quarterly-report.pdf', {
  security: { ownerPassword: 'owner-secret', permissions: ['print'] },
  imageCompression: 'MEDIUM',
});
```

브라우저가 `quarterly-report.pdf`를 내려받습니다. 뷰어는 제목으로 "분기 보고서", 작성자로 "재무팀"을 보여 줍니다. 파일은 비밀번호 없이 열리지만 글자 복사와 편집은 막혀 있고 인쇄는 허용됩니다.

## 하나씩 살펴보기

1. **문서를 설명합니다.** `Document`는 `title`, `author`, `subject`, `keywords`, `creator`를 받습니다. 모두 문자열이고 모두 선택입니다. 이 값은 PDF의 정보 사전에 들어가며, 모든 뷰어가 "문서 속성"에서 이것을 읽습니다.

2. **파일 이름을 정합니다.** `downloadPdf`의 둘째 인자가 브라우저가 저장하는 파일 이름입니다. `renderPdf`·`renderPdfToBlob`·`renderPdfToBytes`는 이름을 받지 않습니다. 바이트를 저장하거나 보낼 때 직접 정합니다. [렌더링 API](./35-rendering-api.md)를 보세요.

3. **열 때 비밀번호를 요구합니다.** `security.userPassword`는 독자가 입력해야 하는 비밀번호입니다. 없으면 파일이 열리지 않습니다.

   ```tsx
   await renderPdfToBytes(<Report />, { security: { userPassword: 'read-me' } });
   ```

4. **독자가 할 수 있는 일을 제한합니다.** `security.permissions`는 허용할 것을 나열합니다: `'print'`, `'modify'`, `'copy'`, `'annot-forms'`(주석과 폼 입력). 목록에 없는 것은 뷰어가 막습니다. `security.ownerPassword`는 그 제한을 푸는 비밀번호입니다. `ownerPassword`만 있고 `userPassword`가 없는 파일은 자유롭게 열리되 제한은 유지됩니다.

   ```tsx
   security: { ownerPassword: 'owner-secret', permissions: ['print', 'copy'] }
   ```

5. **이미지 압축을 고릅니다.** `imageCompression`은 모든 `Image`와 래스터화되는 모든 `Svg`에 적용됩니다. 기본값은 `'FAST'`입니다. `'MEDIUM'`과 `'SLOW'`는 파일이 더 작아지고 시간이 더 걸리며, `'NONE'`은 픽셀을 그대로 저장합니다.

6. **XMP 메타데이터를 넣습니다.** 일부 작업 흐름(아카이빙, 인쇄소)은 XMP 패킷을 요구합니다. `xmpMetadata`에 XML을 문자열로 넘기면 그대로 삽입됩니다.

   ```tsx
   xmpMetadata: '<x:xmpmeta xmlns:x="adobe:ns:meta/">…</x:xmpmeta>'
   ```

7. **직접 만든 jsPDF 인스턴스를 씁니다.** `paper`에 함수를 넘기면([Document와 Page](./02-document-and-page.md) 참고) jsPDF 인스턴스를 직접 만듭니다. 암호화는 그 인스턴스에 넣으세요. `paper` 함수와 `security`는 함께 쓸 수 없습니다.

## 옵션

`Document`의 속성:

| 속성 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `title` | `string` | – | 뷰어가 보여 주는 제목. |
| `author` | `string` | – | 작성자. |
| `subject` | `string` | – | 주제. |
| `keywords` | `string` | – | 키워드. 보통 쉼표로 구분합니다. |
| `creator` | `string` | – | 문서를 만든 응용 프로그램. |

렌더링 옵션:

| 옵션 | 타입 | 기본값 | 하는 일 |
| --- | --- | --- | --- |
| `security` | `PdfSecurityOptions` | 없음 | 파일을 암호화하고 뷰어 권한을 정합니다. `paper` 함수와 함께 쓸 수 없습니다. |
| `security.userPassword` | `string` | `''` | 파일을 여는 데 필요한 비밀번호. |
| `security.ownerPassword` | `string` | `''` | 권한을 바꾸는 데 필요한 비밀번호. |
| `security.permissions` | `('print' \| 'modify' \| 'copy' \| 'annot-forms')[]` | `[]` | 뷰어가 허용할 동작. 비어 있으면 넷 다 막습니다. |
| `imageCompression` | `'NONE' \| 'FAST' \| 'MEDIUM' \| 'SLOW'` | `'FAST'` | `Image`와 래스터화된 `Svg`의 압축. |
| `xmpMetadata` | `string` | – | 파일에 삽입할 XMP XML. |

파일 이름은 `downloadPdf(tree, fileName, config)`의 둘째 인자입니다.

## 자주 하는 실수

- **뷰어가 파일 이름을 제목으로 보여 줍니다.** `Document`에 `title`이 없습니다. `title="…"`을 넣으세요. 파일 이름은 다운로드 이름일 뿐입니다.
- **비밀번호를 묻지 않고 파일이 열립니다.** `ownerPassword`만 설정했습니다. 비밀번호 입력창은 `userPassword`가 있어야 뜹니다.
- **내 뷰어에서는 여전히 복사가 됩니다.** 권한은 뷰어가 자발적으로 지키는 플래그이고 RC4 40비트는 약합니다. 실제 보호가 필요하면 다른 도구로 바이트를 다시 암호화하세요.
- **렌더링이 `pass encryption to your own jsPDF factory instead of config.security`를 던집니다.** `paper` 함수와 `security`를 함께 썼습니다. 팩토리 안에서 암호화를 설정하거나 `paper`의 문자열·객체 형태를 쓰세요.
- **`imageCompression`이 `'SLOW'`인데 파일이 큽니다.** 이 옵션은 래스터 이미지에만 영향을 줍니다. 벡터 내용, 글자, 포함된 폰트는 바뀌지 않습니다.

## 직접 해보기

- 예제 파일: [examples/guide/34-output-options-and-security.tsx](../../examples/guide/34-output-options-and-security.tsx)
- 플레이그라운드: `npm run playground`를 실행하고 예제 목록에서 **34 · Output options and security**를 고릅니다. PDF를 내려받아 문서 속성을 열어 보세요. 소유자 비밀번호는 `guide-34`입니다. **Language**를 바꿔 영문판과 한국어판을 비교할 수 있습니다.
- 렌더링된 PDF: `npm run examples:render`를 실행한 뒤 `examples/output/ko/guide-34-output-options-and-security.pdf`(또는 `en/`)를 엽니다.

## 관련 문서

- [Document와 Page](./02-document-and-page.md): `Document`의 다른 속성과 `paper` 옵션.
- [렌더링 API](./35-rendering-api.md): 어느 함수가 파일 이름을 받고 각각 무엇을 돌려주는지.
- [Image](./19-image.md): `imageCompression`이 적용되는 노드.
- [Svg](./20-svg.md): SVG가 언제 래스터화되어 이미지로 압축되는지.
