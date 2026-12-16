# 장식 모델(Kenney)

사용자 요청(2026-11-29) 「장식이 너무 적다」 → 사용자 선택 「Kenney 무료 묶음」. 기존에 쓰는 Kenney 모델(assets/suburban = City Kit Suburban, web/village/assets/nk = Nature Kit, sk = Survival Kit)과 같은 작가의 묶음.

- 작가: Kenney (www.kenney.nl) — 라이선스 **CC0**(퍼블릭 도메인, 출처 표기 의무 없음). 라이선스 원문: 묶음마다 `LICENSE-kenney-*.txt`(zip 안의 License.txt 그대로)
- 받은 곳(kenney.nl은 이 네트워크에서 403이라 OpenGameArt에서 받음, 2026-11-29). 페이지마다 License 칸 「CC0」, Author 칸 「Kenney」 확인:

| 묶음 | 페이지 | 받은 파일 | zip sha256 |
|---|---|---|---|
| Pirate Kit 2.1 | https://opengameart.org/content/pirate-kit | kenney_pirate-kit_2.1.zip (3,154,665 B) | 667ed2ca…c9943 |
| Fantasy Town Kit 2.0 | https://opengameart.org/content/fantasy-town-kit | kenney_fantasy-town-kit_2.0.zip (3,854,691 B) | 1a7530c0…676ef |
| Holiday Kit 2.0 | https://opengameart.org/content/holiday-kit | kenney_holiday-kit.zip (4,482,244 B) | fde4d514…dd769 |
| Nature Kit 2.1 | https://opengameart.org/content/nature-kit | Nature Kit (2.1).zip (10,537,521 B) | fa7974a0…d769d |

## 파일(20개, 합계 약 323 KB)

| 파일 | 게임 이름 | 원본 | 삼각형 |
|---|---|---|---|
| barrel.glb | 나무통 | Pirate Kit `barrel.glb` | 148 |
| crate.glb | 나무 상자 | Pirate Kit `crate.glb` | 76 |
| crateBottles.glb | 병 상자 | Pirate Kit `crate-bottles.glb` | 572 |
| treasureChest.glb | 보물 상자 | Pirate Kit `chest.glb` | 232 |
| rowboat.glb | 나룻배 | Pirate Kit `boat-row-small.glb` | 168 |
| seaFlag.glb | 흰 깃발 | Pirate Kit `flag.glb` | 144 |
| stallRed.glb | 빨간 노점 | Fantasy Town Kit `stall-red.glb` | 270 |
| stallGreen.glb | 초록 노점 | Fantasy Town Kit `stall-green.glb` | 322 |
| handcart.glb | 손수레 | Fantasy Town Kit `cart.glb` | 608 |
| woodFence.glb | 나무 울타리 | Fantasy Town Kit `fence.glb` | 84 |
| hedge.glb | 산울타리 | Fantasy Town Kit `hedge-large.glb` | 90 |
| lanternPost.glb | 등불 기둥 | Holiday Kit `lantern.glb` | 172 |
| signpost.glb | 표지판 | Nature Kit `sign.glb` | 44 |
| tent.glb | 텐트 | Nature Kit `tent_detailedOpen.glb` | 232 |
| woodpile.glb | 장작 더미 | Nature Kit `log_stackLarge.glb` | 310 |
| mushrooms.glb | 빨간 버섯 | Nature Kit `mushroom_redGroup.glb` | 144 |
| stoneColumn.glb | 돌기둥 | Nature Kit `statue_column.glb` | 122 |
| obelisk.glb | 돌탑 | Nature Kit `statue_obelisk.glb` | 38 |
| stoneRing.glb | 돌 고리 | Nature Kit `statue_ring.glb` | 76 |
| stoneHead.glb | 돌 얼굴상 | Nature Kit `statue_head.glb` | 196 |

## 만든 방법: `python3 -I tools/import_kenney.py <zip을 푼 폴더>`
- 면 수는 그대로. 쓰지 않는 접선(TANGENT)·애니메이션(보물 상자 뚜껑)·Nature Kit의 UV를 뺌
- 텍스처 묶음 셋(해적·판타지 마을·홀리데이)은 묶음의 colormap.png(512px 색 띠표)를 128px로 줄여 glb 안에 넣음(띠 폭 8px이라 색이 섞이지 않음, 모델당 GPU 텍스처 약 0.09 MB)
- Nature Kit 재질 색은 sRGB 값이 적혀 있어 선형으로 바꿈(안 바꾸면 빨간 텐트가 분홍으로 바램). extensionsUsed의 KHR_materials_unlit(쓰는 재질 없음)은 지움, 금속도 0
- **LOD(_1k/_2k/_4k)는 두지 않음**: assets/props의 {T} 단계는 4096px 텍스처를 줄이려는 것인데, 이 모델들은 44~608면에 128px 텍스처 하나(또는 텍스처 없음)라 줄일 것이 없음. catalog.js 경로에 {T}가 없어 그래픽 설정과 상관없이 같은 파일
- 섬에서는 같은 모델끼리 묶어 그림(render/views.js → instances.js): 장식 40개를 놓아도 그리기 호출은 모델 종류 × 메쉬 수만큼
