# EXIF 읽기

JPG, PNG, WebP 사진의 EXIF를 브라우저에서 확인합니다. 지도 링크를 직접 열 때만 OpenStreetMap으로 좌표를 전달합니다. 다운로드는 원본을 변경하지 않고 캔버스에 그린 결과를 새 JPEG로 저장합니다. 투명한 부분은 흰색으로 바뀌고 애니메이션은 정지 이미지로 저장됩니다.

## 로컬 실행 및 검사

```sh
python3 -B server.py
```

브라우저에서 http://localhost:8080 을 엽니다. K12 정적 프로필로 실행하며 서버에는 Python 표준 라이브러리만 사용합니다. 로컬 검사는 Python 3과 Node 22를 사용합니다.

```sh
k12ctl --repo "$PWD" --check-config "$PWD/k12/check.json" check
```

## 포함된 라이브러리

[exifr 7.1.3](https://registry.npmjs.org/exifr/-/exifr-7.1.3.tgz)의 `dist/full.umd.js`를 `public/vendor/exifr.js`로 포함했습니다. [MIT 라이선스](public/vendor/exifr-LICENSE.txt)
